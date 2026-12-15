/**
 * Merchant staff (Phase 4): the store owner invites people, sets their role
 * and removes their access. Every query is filtered by the store id from the
 * request's host, and only accounts with role 'staff' can be changed here,
 * so an owner account can never be demoted or disabled from this page.
 */
import { and, asc, eq, gt, isNull, sql } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { merchantInvites, merchantSessions, merchantUsers } from '$lib/server/db/schema';
import { merchantStaff } from '$lib/server/db/schema-store';
import { auditInsert } from '$lib/server/platform-ops/audit';
import { sendEmail, type Delivery } from '$lib/server/communication/email';
import { staffInviteEmail } from '$lib/server/communication/templates';
import { rootUrl, storeUrl } from '$lib/server/tenant/urls';
import { ROLE_INFO, type MerchantAccess, type StaffRole } from '$lib/identity/merchant-access';
import { DAY_MS, generateToken, hashToken, INVITE_TTL_MS } from './tokens';

/** Keeps a store's team a size one owner can look after. */
export const MAX_STAFF = 25;

type StoreRef = { id: string; slug: string; name: string };
type Actor = { id: string; name: string };

export type TeamMember = {
	id: string;
	name: string;
	email: string;
	access: MerchantAccess | null;
	isOwner: boolean;
	status: 'invited' | 'active' | 'disabled';
	lastLoginAt: Date | null;
	createdAt: Date;
	inviteOpen: boolean;
};

export async function listTeam(storeId: string): Promise<TeamMember[]> {
	const now = new Date();
	const rows = await db
		.select({
			id: merchantUsers.id,
			name: merchantUsers.name,
			email: merchantUsers.email,
			role: merchantUsers.role,
			staffRole: merchantStaff.role,
			status: merchantUsers.status,
			lastLoginAt: merchantUsers.lastLoginAt,
			createdAt: merchantUsers.createdAt,
			inviteOpen: sql<boolean>`exists (select 1 from ${merchantInvites} where ${and(
				eq(merchantInvites.storeId, storeId),
				sql`${merchantInvites.merchantUserId} = "merchant_users"."id"`,
				isNull(merchantInvites.acceptedAt),
				isNull(merchantInvites.revokedAt),
				gt(merchantInvites.expiresAt, now)
			)})`
		})
		.from(merchantUsers)
		.leftJoin(
			merchantStaff,
			and(
				eq(merchantStaff.storeId, merchantUsers.storeId),
				eq(merchantStaff.merchantUserId, merchantUsers.id)
			)
		)
		.where(eq(merchantUsers.storeId, storeId))
		.orderBy(
			sql`case when ${merchantUsers.role} = 'owner' then 0 else 1 end`,
			sql`case ${merchantUsers.status} when 'active' then 0 when 'invited' then 1 else 2 end`,
			asc(merchantUsers.name)
		);

	return rows.map(({ role, staffRole, ...r }) => ({
		...r,
		isOwner: role === 'owner',
		access: role === 'owner' ? 'owner' : (staffRole ?? null)
	}));
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type StaffInput = { name: string; email: string; role: StaffRole };

export function readStaffForm(form: FormData, isRole: (v: unknown) => v is StaffRole) {
	const name = String(form.get('name') ?? '')
		.trim()
		.replace(/\s+/g, ' ');
	const email = String(form.get('email') ?? '')
		.trim()
		.toLowerCase();
	const role = form.get('role');
	const errors: Partial<Record<keyof StaffInput, string>> = {};
	if (name.length < 2 || name.length > 80) errors.name = 'Enter their name.';
	if (!EMAIL.test(email) || email.length > 254) errors.email = 'Enter a valid email address.';
	if (!isRole(role)) errors.role = 'Choose a role.';
	return {
		values: { name, email, role: (isRole(role) ? role : 'orders') as StaffRole },
		errors: Object.keys(errors).length ? errors : null
	};
}

async function emailExists(storeId: string, email: string) {
	const [row] = await db
		.select({ id: merchantUsers.id })
		.from(merchantUsers)
		.where(and(eq(merchantUsers.storeId, storeId), eq(sql`lower(${merchantUsers.email})`, email)))
		.limit(1);
	return !!row;
}

async function staffCount(storeId: string) {
	const [row] = await db
		.select({ n: sql<number>`count(*)::int` })
		.from(merchantUsers)
		.where(
			and(
				eq(merchantUsers.storeId, storeId),
				eq(merchantUsers.role, 'staff'),
				sql`${merchantUsers.status} <> 'disabled'`
			)
		);
	return row?.n ?? 0;
}

export type InviteResult =
	{ ok: true; delivery: Delivery | 'failed' } | { ok: false; field?: 'email'; message: string };

export async function inviteStaff(
	store: StoreRef,
	actor: Actor,
	input: StaffInput,
	current: URL
): Promise<InviteResult> {
	if (await emailExists(store.id, input.email)) {
		return {
			ok: false,
			field: 'email',
			message: 'Someone with this email is already on your team.'
		};
	}
	if ((await staffCount(store.id)) >= MAX_STAFF) {
		return { ok: false, message: `A store can have up to ${MAX_STAFF} staff accounts.` };
	}

	const merchantUserId = crypto.randomUUID();
	const token = generateToken();
	try {
		await db.batch([
			db.insert(merchantUsers).values({
				id: merchantUserId,
				storeId: store.id,
				email: input.email,
				name: input.name,
				role: 'staff',
				status: 'invited'
			}),
			db.insert(merchantStaff).values({
				storeId: store.id,
				merchantUserId,
				role: input.role,
				invitedByMerchantUserId: actor.id
			}),
			db.insert(merchantInvites).values({
				storeId: store.id,
				merchantUserId,
				tokenHash: hashToken(token),
				expiresAt: new Date(Date.now() + INVITE_TTL_MS)
			}),
			auditInsert({
				storeId: store.id,
				actorType: 'merchant',
				actorId: actor.id,
				action: 'staff.invited',
				metadata: { memberId: merchantUserId, role: input.role }
			})
		]);
	} catch (err) {
		// Two invites for the same email at once: the unique index stops the second.
		if (await emailExists(store.id, input.email)) {
			return {
				ok: false,
				field: 'email',
				message: 'Someone with this email is already on your team.'
			};
		}
		throw err;
	}

	const delivery = await emailInvite(store, actor, {
		...input,
		token,
		memberId: merchantUserId,
		current
	});
	return { ok: true, delivery };
}

/** A staff account of this store, or null. Owners are never returned. */
async function findStaff(storeId: string, memberId: string) {
	const [row] = await db
		.select({
			id: merchantUsers.id,
			name: merchantUsers.name,
			email: merchantUsers.email,
			status: merchantUsers.status,
			hasPassword: sql<boolean>`${merchantUsers.passwordHash} is not null`,
			role: merchantStaff.role
		})
		.from(merchantUsers)
		.leftJoin(
			merchantStaff,
			and(
				eq(merchantStaff.storeId, merchantUsers.storeId),
				eq(merchantStaff.merchantUserId, merchantUsers.id)
			)
		)
		.where(
			and(
				eq(merchantUsers.storeId, storeId),
				eq(merchantUsers.id, memberId),
				eq(merchantUsers.role, 'staff')
			)
		)
		.limit(1);
	return row ?? null;
}

const revokeOpenInvites = (storeId: string, memberId: string) =>
	db
		.update(merchantInvites)
		.set({ revokedAt: new Date() })
		.where(
			and(
				eq(merchantInvites.storeId, storeId),
				eq(merchantInvites.merchantUserId, memberId),
				isNull(merchantInvites.acceptedAt),
				isNull(merchantInvites.revokedAt)
			)
		);

export type MemberResult =
	{ ok: true; delivery?: Delivery | 'failed' } | { ok: false; message: string };

const NOT_FOUND = { ok: false as const, message: 'That team member was not found.' };

export async function changeStaffRole(
	storeId: string,
	actor: Actor,
	memberId: string,
	role: StaffRole
): Promise<MemberResult> {
	const member = await findStaff(storeId, memberId);
	if (!member) return NOT_FOUND;
	if (member.role === role) return { ok: true };

	await db.batch([
		db
			.insert(merchantStaff)
			.values({ storeId, merchantUserId: memberId, role, invitedByMerchantUserId: actor.id })
			.onConflictDoUpdate({
				target: [merchantStaff.storeId, merchantStaff.merchantUserId],
				set: { role, updatedAt: new Date() }
			}),
		auditInsert({
			storeId,
			actorType: 'merchant',
			actorId: actor.id,
			action: 'staff.role_changed',
			metadata: { memberId, from: member.role, to: role }
		})
	]);
	return { ok: true };
}

/** Removes access at once: signs them out everywhere and voids any open invite. */
export async function disableStaff(
	storeId: string,
	actor: Actor,
	memberId: string
): Promise<MemberResult> {
	const member = await findStaff(storeId, memberId);
	if (!member) return NOT_FOUND;
	if (member.status === 'disabled') return { ok: true };

	await db.batch([
		db
			.update(merchantUsers)
			.set({ status: 'disabled' })
			.where(
				and(
					eq(merchantUsers.storeId, storeId),
					eq(merchantUsers.id, memberId),
					eq(merchantUsers.role, 'staff')
				)
			),
		db
			.delete(merchantSessions)
			.where(
				and(eq(merchantSessions.storeId, storeId), eq(merchantSessions.merchantUserId, memberId))
			),
		revokeOpenInvites(storeId, memberId),
		auditInsert({
			storeId,
			actorType: 'merchant',
			actorId: actor.id,
			action: 'staff.disabled',
			metadata: { memberId }
		})
	]);
	return { ok: true };
}

/**
 * Gives access back. Someone who had chosen a password can sign in again at
 * once; someone who never accepted their invite gets a fresh one.
 */
export async function enableStaff(
	store: StoreRef,
	actor: Actor,
	memberId: string,
	current: URL
): Promise<MemberResult> {
	const member = await findStaff(store.id, memberId);
	if (!member) return NOT_FOUND;
	if (member.status !== 'disabled') return { ok: true };
	if ((await staffCount(store.id)) >= MAX_STAFF) {
		return { ok: false, message: `A store can have up to ${MAX_STAFF} staff accounts.` };
	}

	const where = and(
		eq(merchantUsers.storeId, store.id),
		eq(merchantUsers.id, memberId),
		eq(merchantUsers.role, 'staff'),
		eq(merchantUsers.status, 'disabled')
	);
	const audit = auditInsert({
		storeId: store.id,
		actorType: 'merchant',
		actorId: actor.id,
		action: 'staff.enabled',
		metadata: { memberId }
	});

	if (member.hasPassword) {
		await db.batch([db.update(merchantUsers).set({ status: 'active' }).where(where), audit]);
		return { ok: true };
	}

	const token = generateToken();
	await db.batch([
		db.update(merchantUsers).set({ status: 'invited' }).where(where),
		db.insert(merchantInvites).values({
			storeId: store.id,
			merchantUserId: memberId,
			tokenHash: hashToken(token),
			expiresAt: new Date(Date.now() + INVITE_TTL_MS)
		}),
		audit
	]);
	const delivery = await emailInvite(store, actor, {
		name: member.name,
		email: member.email,
		role: member.role ?? 'orders',
		token,
		memberId,
		current
	});
	return { ok: true, delivery };
}

/** A new invite link for someone who has not accepted yet; the old link stops working. */
export async function resendStaffInvite(
	store: StoreRef,
	actor: Actor,
	memberId: string,
	current: URL
): Promise<MemberResult> {
	const member = await findStaff(store.id, memberId);
	if (!member) return NOT_FOUND;
	if (member.status !== 'invited') {
		return { ok: false, message: 'They have already accepted their invite.' };
	}

	const token = generateToken();
	await db.batch([
		revokeOpenInvites(store.id, memberId),
		db.insert(merchantInvites).values({
			storeId: store.id,
			merchantUserId: memberId,
			tokenHash: hashToken(token),
			expiresAt: new Date(Date.now() + INVITE_TTL_MS)
		}),
		auditInsert({
			storeId: store.id,
			actorType: 'merchant',
			actorId: actor.id,
			action: 'staff.invite_resent',
			metadata: { memberId }
		})
	]);
	const delivery = await emailInvite(store, actor, {
		name: member.name,
		email: member.email,
		role: member.role ?? 'orders',
		token,
		memberId,
		current
	});
	return { ok: true, delivery };
}

async function emailInvite(
	store: StoreRef,
	actor: Actor,
	args: StaffInput & { token: string; memberId: string; current: URL }
): Promise<Delivery | 'failed'> {
	const info = ROLE_INFO[args.role];
	try {
		return await sendEmail(
			staffInviteEmail({
				homeUrl: rootUrl(args.current),
				to: args.email,
				name: args.name,
				invitedBy: actor.name,
				storeName: store.name,
				storeUrl: storeUrl(args.current, store.slug),
				inviteUrl: storeUrl(args.current, store.slug, `/admin/invite/${args.token}`),
				roleLabel: info.label,
				roleSummary: info.summary,
				expiresInDays: Math.round(INVITE_TTL_MS / DAY_MS)
			})
		);
	} catch (err) {
		// Log the failure, never the token, the link or the address.
		console.error(
			`[email] Staff invite ${args.memberId} for store ${store.id} failed:`,
			(err as Error).message
		);
		return 'failed';
	}
}
