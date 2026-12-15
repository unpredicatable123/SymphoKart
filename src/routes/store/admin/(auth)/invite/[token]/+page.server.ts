import { fail, redirect } from '@sveltejs/kit';
import { and, eq, gt, isNull, sql } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { merchantInvites, merchantUsers } from '$lib/server/db/schema';
import { createMerchantSession, findOpenInvite } from '$lib/server/identity/merchant';
import { setSessionCookie } from '$lib/server/identity/cookies';
import { hashPassword, passwordProblem } from '$lib/server/identity/password';
import { auditInsert } from '$lib/server/platform-ops/audit';
import { requireStore } from '$lib/server/identity/guards';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, params }) => {
	const store = requireStore(locals);
	const invite = await findOpenInvite(store.id, params.token);
	return {
		invite: invite
			? { name: invite.name, email: invite.email, owner: invite.role === 'owner' }
			: null
	};
};

export const actions: Actions = {
	default: async ({ locals, params, request, cookies }) => {
		const store = requireStore(locals);
		const invite = await findOpenInvite(store.id, params.token);
		if (!invite) return fail(410, { error: 'This invite link has expired or was already used.' });

		const form = await request.formData();
		const name = String(form.get('name') ?? '').trim();
		const password = String(form.get('password') ?? '');
		const confirm = String(form.get('confirm') ?? '');

		const errors: Record<string, string> = {};
		if (name.length < 2) errors.name = 'Enter your name.';
		const pw = passwordProblem(password);
		if (pw) errors.password = pw;
		else if (password !== confirm) errors.confirm = 'The two passwords do not match.';
		if (Object.keys(errors).length) return fail(400, { name, errors });

		const passwordHash = await hashPassword(password);
		const now = new Date();

		// One transaction. The account is activated only while the invite is
		// still open, so a link revoked or used a moment ago cannot set a password.
		const [activated] = await db.batch([
			db
				.update(merchantUsers)
				.set({ name, passwordHash, status: 'active' })
				.where(
					and(
						eq(merchantUsers.storeId, store.id),
						eq(merchantUsers.id, invite.merchantUserId),
						eq(merchantUsers.status, 'invited'),
						sql`exists (select 1 from ${merchantInvites} where ${and(
							eq(merchantInvites.id, invite.inviteId),
							eq(merchantInvites.storeId, store.id),
							isNull(merchantInvites.acceptedAt),
							isNull(merchantInvites.revokedAt),
							gt(merchantInvites.expiresAt, now)
						)})`
					)
				)
				.returning({ id: merchantUsers.id }),
			db
				.update(merchantInvites)
				.set({ acceptedAt: now })
				.where(
					and(
						eq(merchantInvites.storeId, store.id),
						eq(merchantInvites.id, invite.inviteId),
						isNull(merchantInvites.acceptedAt)
					)
				),
			auditInsert({
				storeId: store.id,
				actorType: 'merchant',
				actorId: invite.merchantUserId,
				action: 'merchant.invite_accepted'
			})
		]);

		if (!activated.length) {
			return fail(410, { error: 'This invite link has expired or was already used.' });
		}

		const { token, expiresAt } = await createMerchantSession(store.id, invite.merchantUserId);
		setSessionCookie(cookies, 'merchant', token, expiresAt);
		redirect(303, '/admin?welcome=1');
	}
};
