/**
 * Custom domains (Phase 4), connected by hand:
 *
 * 1. The store owner adds a domain. It is saved as pending with a random
 *    token for their TXT record.
 * 2. "Check DNS" looks up the TXT record. Once found, the domain is verified:
 *    this store has proven it owns the name, so requests for it are served
 *    from this store. The SymphoKart team is told (activity log, and email if
 *    PLATFORM_ALERT_EMAIL is set) to add the domain to the Vercel project,
 *    which issues the SSL certificate.
 * 3. The next check fetches https://{domain}/.well-known/symphokart-domain.
 *    When that answers with this domain's proof, SSL works and the domain is
 *    active.
 *
 * The subdomain keeps working throughout and after, so a domain that lapses
 * never takes the store offline.
 */
import { createHash, randomBytes } from 'node:crypto';
import { Resolver } from 'node:dns/promises';
import { and, eq, isNotNull, ne, sql } from 'drizzle-orm';
import { env } from '$env/dynamic/private';
import { env as publicEnv } from '$env/dynamic/public';
import { db } from '$lib/server/db';
import { stores } from '$lib/server/db/schema';
import { storeDomains, type StoreDomain } from '$lib/server/db/schema-store';
import { auditInsert } from '$lib/server/platform-ops/audit';
import { rootUrl } from '$lib/server/tenant/urls';
import { sendEmail } from '$lib/server/communication/email';
import { domainSetupEmail } from '$lib/server/communication/templates';
import {
	domainProblem,
	isApex,
	pointsAtUs,
	txtMatches,
	VERIFY_PREFIX,
	wwwAlias,
	type DnsTargets
} from '$lib/tenant/domain';

type StoreRef = { id: string; slug: string; name: string };
type Actor = { id: string };

/** Where merchants point their domain: Vercel's documented targets unless set. */
export function dnsTargets(): DnsTargets {
	return {
		cname: (env.CUSTOM_DOMAIN_CNAME || 'cname.vercel-dns.com').toLowerCase(),
		a: env.CUSTOM_DOMAIN_A || '76.76.21.21'
	};
}

export async function getStoreDomain(storeId: string): Promise<StoreDomain | null> {
	const [row] = await db
		.select()
		.from(storeDomains)
		.where(eq(storeDomains.storeId, storeId))
		.limit(1);
	return row ?? null;
}

/** Proof the domain reaches this store; not secret, it only has to match. */
export function domainProof(domainId: string): string {
	return createHash('sha256').update(`symphokart-domain:${domainId}`).digest('hex');
}

// ---------------------------------------------------------------------------
// Request routing
// ---------------------------------------------------------------------------

const storeColumns = { id: stores.id, slug: stores.slug, name: stores.name, status: stores.status };

/**
 * The store that has proven it owns this host, or, for www.{a main domain a
 * store owns}, where to redirect. Only verified domains count.
 */
export async function findStoreByDomain(host: string) {
	const [row] = await db
		.select(storeColumns)
		.from(storeDomains)
		.innerJoin(stores, eq(stores.id, storeDomains.storeId))
		.where(and(eq(storeDomains.hostname, host), isNotNull(storeDomains.verifiedAt)))
		.limit(1);
	if (row) return { store: row, redirectTo: null };

	if (host.startsWith('www.')) {
		const apex = host.slice(4);
		if (isApex(apex)) {
			const [main] = await db
				.select({ hostname: storeDomains.hostname })
				.from(storeDomains)
				.where(and(eq(storeDomains.hostname, apex), isNotNull(storeDomains.verifiedAt)))
				.limit(1);
			if (main) return { store: null, redirectTo: main.hostname };
		}
	}
	return { store: null, redirectTo: null };
}

// ---------------------------------------------------------------------------
// Owner actions
// ---------------------------------------------------------------------------

export type DomainResult = { ok: true } | { ok: false; message: string };

async function verifiedElsewhere(storeId: string, hostname: string) {
	const [row] = await db
		.select({ id: storeDomains.id })
		.from(storeDomains)
		.where(
			and(
				eq(storeDomains.hostname, hostname),
				isNotNull(storeDomains.verifiedAt),
				ne(storeDomains.storeId, storeId)
			)
		)
		.limit(1);
	return !!row;
}

const TAKEN =
	'This domain is already connected to another SymphoKart store. If it is yours, contact SymphoKart support.';

export async function addStoreDomain(
	store: StoreRef,
	actor: Actor,
	hostname: string
): Promise<DomainResult> {
	const problem = domainProblem(hostname, publicEnv.PUBLIC_ROOT_DOMAIN || 'localhost');
	if (problem) return { ok: false, message: problem };
	if (await getStoreDomain(store.id))
		return { ok: false, message: 'Remove your current domain before adding another.' };
	if (await verifiedElsewhere(store.id, hostname)) return { ok: false, message: TAKEN };

	try {
		await db.batch([
			db.insert(storeDomains).values({
				storeId: store.id,
				hostname,
				verificationToken: randomBytes(12).toString('hex'),
				addedByMerchantUserId: actor.id
			}),
			auditInsert({
				storeId: store.id,
				actorType: 'merchant',
				actorId: actor.id,
				action: 'domain.added',
				metadata: { hostname }
			})
		]);
	} catch (err) {
		// Two tabs adding at once: the one-per-store constraint stops the second.
		if (await getStoreDomain(store.id))
			return { ok: false, message: 'Remove your current domain before adding another.' };
		throw err;
	}
	return { ok: true };
}

export async function removeStoreDomain(
	store: StoreRef,
	actor: Actor,
	current: URL
): Promise<DomainResult> {
	const domain = await getStoreDomain(store.id);
	if (!domain) return { ok: true };
	await db.batch([
		db
			.delete(storeDomains)
			.where(and(eq(storeDomains.storeId, store.id), eq(storeDomains.id, domain.id))),
		auditInsert({
			storeId: store.id,
			actorType: 'merchant',
			actorId: actor.id,
			action: 'domain.removed',
			metadata: { hostname: domain.hostname }
		})
	]);
	// A domain the team added to Vercel should come off it too.
	if (domain.verifiedAt) await alertTeam('removed', store, domain.hostname, current);
	return { ok: true };
}

// ---------------------------------------------------------------------------
// Checking
// ---------------------------------------------------------------------------

export type DnsAnswer = { txt: string[][]; cname: string[]; a: string[] };

const CHECK_GAP_MS = 10_000;

/** Fresh answers from public resolvers, not a cached local one. Empty when there is no record. */
export async function lookupDns(hostname: string): Promise<DnsAnswer> {
	const r = new Resolver({ timeout: 3000, tries: 2 });
	r.setServers(['1.1.1.1', '8.8.8.8']);
	const none = <T>(p: Promise<T[]>) => p.catch(() => [] as T[]);
	const [txt, cname, a] = await Promise.all([
		none(r.resolveTxt(`${VERIFY_PREFIX}.${hostname}`)),
		none(r.resolveCname(hostname)),
		none(r.resolve4(hostname))
	]);
	return { txt, cname, a };
}

/** Whether https://{hostname} reaches this exact domain record through SymphoKart. */
export async function probeHttps(hostname: string, domainId: string): Promise<boolean> {
	try {
		const res = await fetch(`https://${hostname}/.well-known/symphokart-domain`, {
			redirect: 'manual',
			signal: AbortSignal.timeout(8000),
			headers: { 'user-agent': 'SymphoKart domain check' }
		});
		if (res.status !== 200) return false;
		return (await res.text()).trim() === domainProof(domainId);
	} catch {
		return false;
	}
}

const PROBLEMS = {
	txt: 'We could not find the TXT record yet. New DNS records can take up to an hour to show, sometimes longer.',
	pointing:
		'Ownership is confirmed, but the domain does not point to SymphoKart yet. Add the second record below.',
	ssl: 'Ownership is confirmed. SymphoKart is switching on the secure certificate, which usually takes up to one working day.',
	lost: 'Your domain stopped reaching your store over HTTPS. Check that the DNS records below are still in place.'
};

export async function checkStoreDomain(
	store: StoreRef,
	actor: Actor,
	current: URL,
	deps: { lookup?: typeof lookupDns; probe?: typeof probeHttps } = {}
): Promise<DomainResult> {
	const lookup = deps.lookup ?? lookupDns;
	const probe = deps.probe ?? probeHttps;

	const domain = await getStoreDomain(store.id);
	if (!domain) return { ok: false, message: 'Add a domain first.' };
	if (domain.lastCheckedAt && Date.now() - domain.lastCheckedAt.getTime() < CHECK_GAP_MS)
		return { ok: true };

	const answer = await lookup(domain.hostname);
	const targets = dnsTargets();
	const dnsOk = pointsAtUs(answer, targets);
	const now = new Date();
	const where = and(eq(storeDomains.storeId, store.id), eq(storeDomains.id, domain.id));

	// Step 1: ownership.
	let verified = !!domain.verifiedAt;
	if (!verified) {
		if (!txtMatches(answer.txt, domain.verificationToken)) {
			await db
				.update(storeDomains)
				.set({ dnsOk, lastCheckedAt: now, lastProblem: PROBLEMS.txt, updatedAt: now })
				.where(where);
			return { ok: true };
		}
		if (await verifiedElsewhere(store.id, domain.hostname)) {
			await db
				.update(storeDomains)
				.set({ dnsOk, lastCheckedAt: now, lastProblem: TAKEN, updatedAt: now })
				.where(where);
			return { ok: false, message: TAKEN };
		}
		try {
			await db.batch([
				db
					.update(storeDomains)
					.set({ status: 'verified', verifiedAt: now, updatedAt: now })
					.where(and(where, sql`${storeDomains.verifiedAt} is null`)),
				auditInsert({
					storeId: store.id,
					actorType: 'merchant',
					actorId: actor.id,
					action: 'domain.verified',
					metadata: { hostname: domain.hostname }
				})
			]);
		} catch {
			// Another store proved the same name a moment ago (unique index).
			return { ok: false, message: TAKEN };
		}
		verified = true;
		await alertTeam('verified', store, domain.hostname, current);
	}

	// Step 2: pointing and HTTPS.
	const reachable = dnsOk ? await probe(domain.hostname, domain.id) : false;
	const wasActive = domain.status === 'active';
	const status = reachable ? 'active' : 'verified';
	const problem = reachable
		? null
		: wasActive
			? PROBLEMS.lost
			: dnsOk
				? PROBLEMS.ssl
				: PROBLEMS.pointing;

	await db.batch([
		db
			.update(storeDomains)
			.set({
				status,
				dnsOk,
				lastCheckedAt: now,
				lastProblem: problem,
				activeAt: reachable ? (domain.activeAt ?? now) : domain.activeAt,
				updatedAt: now
			})
			.where(where),
		...(reachable && !wasActive
			? [
					auditInsert({
						storeId: store.id,
						actorType: 'merchant',
						actorId: actor.id,
						action: 'domain.active',
						metadata: { hostname: domain.hostname }
					})
				]
			: [])
	]);
	return { ok: true };
}

/** Tells the SymphoKart team to add (or remove) the domain in Vercel, when an inbox is set. */
async function alertTeam(
	kind: 'verified' | 'removed',
	store: StoreRef,
	hostname: string,
	current: URL
) {
	const to = env.PLATFORM_ALERT_EMAIL;
	if (!to) return;
	try {
		await sendEmail(
			domainSetupEmail({
				homeUrl: rootUrl(current),
				to,
				kind,
				storeName: store.name,
				storeSlug: store.slug,
				hostname,
				www: wwwAlias(hostname)
			})
		);
	} catch (err) {
		console.error(`[email] Domain alert for store ${store.id} failed:`, (err as Error).message);
	}
}
