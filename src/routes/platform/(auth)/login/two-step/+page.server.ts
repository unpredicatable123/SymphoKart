import { fail, redirect } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { platformUsers } from '$lib/server/db/schema';
import { createPlatformSession, requestMeta } from '$lib/server/identity/platform';
import {
	clearLoginChallenge,
	readLoginChallenge,
	verifySecondStep
} from '$lib/server/identity/platform-two-step';
import {
	clearAttempts,
	isThrottled,
	recordAttempt,
	throttleMessage
} from '$lib/server/identity/throttle';
import { setSessionCookie } from '$lib/server/identity/cookies';
import { safeNext } from '$lib/server/identity/guards';
import { audit } from '$lib/server/platform-ops/audit';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals, cookies, url }) => {
	if (locals.platformUser) redirect(303, safeNext(url.searchParams.get('next'), '/'));
	if (!readLoginChallenge(cookies)) redirect(303, '/login?expired=1');
	return {};
};

export const actions: Actions = {
	default: async (event) => {
		const { cookies, request, url, locals } = event;
		if (locals.host.kind !== 'platform') return fail(404);

		const userId = readLoginChallenge(cookies);
		if (!userId) redirect(303, '/login?expired=1');

		const [user] = await db
			.select({ email: platformUsers.email })
			.from(platformUsers)
			.where(eq(platformUsers.id, userId))
			.limit(1);
		if (!user) {
			clearLoginChallenge(cookies);
			redirect(303, '/login?expired=1');
		}

		const meta = requestMeta(event);
		if (await isThrottled('two_step', user.email, meta.ip)) {
			// Too many wrong codes: make them start again from the password.
			clearLoginChallenge(cookies);
			return fail(429, { error: throttleMessage('two_step'), restart: true });
		}

		const code = String((await request.formData()).get('code') ?? '');
		if (!code.trim()) return fail(400, { error: 'Enter the code from your app.' });

		const method = await verifySecondStep(userId, code);
		if (!method) {
			await Promise.all([
				recordAttempt('two_step', user.email, meta.ip),
				audit({
					actorType: 'platform',
					actorId: userId,
					action: 'platform.two_step_failed',
					metadata: { ip: meta.ip }
				})
			]);
			return fail(400, {
				error: 'That code is not right, or was already used. Try the newest one.'
			});
		}

		await clearAttempts('two_step', user.email);
		clearLoginChallenge(cookies);
		const { token, expiresAt } = await createPlatformSession(userId, meta);
		setSessionCookie(cookies, 'platform', token, expiresAt);
		await audit({
			actorType: 'platform',
			actorId: userId,
			action: 'platform.signed_in',
			metadata: { ip: meta.ip, method }
		});

		redirect(303, safeNext(url.searchParams.get('next'), '/'));
	}
};
