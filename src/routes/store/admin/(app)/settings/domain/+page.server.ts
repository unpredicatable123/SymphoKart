import { fail } from '@sveltejs/kit';
import { requireMerchant } from '$lib/server/identity/guards';
import {
	addStoreDomain,
	checkStoreDomain,
	dnsTargets,
	getStoreDomain,
	removeStoreDomain
} from '$lib/server/tenant/domains';
import { storeDisplayHost } from '$lib/server/tenant/urls';
import { cleanDomainInput, requiredRecords, wwwAlias } from '$lib/tenant/domain';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	const { store } = requireMerchant(locals);
	const domain = await getStoreDomain(store.id);
	const targets = dnsTargets();
	const www = domain ? wwwAlias(domain.hostname) : null;
	return {
		subdomain: storeDisplayHost(store.slug),
		targets,
		domain: domain
			? {
					hostname: domain.hostname,
					status: domain.status,
					dnsOk: domain.dnsOk,
					lastCheckedAt: domain.lastCheckedAt,
					lastProblem: domain.lastProblem,
					verifiedAt: domain.verifiedAt,
					activeAt: domain.activeAt,
					records: requiredRecords(domain.hostname, domain.verificationToken, targets),
					www
				}
			: null
	};
};

/** The hook keeps everyone but the owner off this page; each action checks again. */
function owner(locals: App.Locals) {
	const { store, user } = requireMerchant(locals);
	return user.access === 'owner' ? { store, actor: { id: user.id } } : null;
}

const DENIED = 'Only the store owner can change the domain.';

export const actions: Actions = {
	add: async ({ locals, request }) => {
		const ctx = owner(locals);
		if (!ctx) return fail(403, { message: DENIED });
		const raw = String((await request.formData()).get('hostname') ?? '');
		const hostname = cleanDomainInput(raw);
		const result = await addStoreDomain(ctx.store, ctx.actor, hostname);
		if (!result.ok) return fail(400, { hostname: raw.trim(), error: result.message });
		return { done: 'added' };
	},

	check: async ({ locals, url }) => {
		const ctx = owner(locals);
		if (!ctx) return fail(403, { message: DENIED });
		const result = await checkStoreDomain(ctx.store, ctx.actor, url);
		if (!result.ok) return fail(400, { message: result.message });
		return { done: 'checked' };
	},

	remove: async ({ locals, url }) => {
		const ctx = owner(locals);
		if (!ctx) return fail(403, { message: DENIED });
		await removeStoreDomain(ctx.store, ctx.actor, url);
		return { done: 'removed' };
	}
};
