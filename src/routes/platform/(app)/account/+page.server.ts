import { fail } from '@sveltejs/kit';
import { requirePlatformUser } from '$lib/server/identity/guards';
import {
	listPlatformSessions,
	PLATFORM_IDLE_MS,
	requestMeta,
	revokeOtherSessionsQuery,
	revokePlatformSession
} from '$lib/server/identity/platform';
import {
	changePlatformPassword,
	checkCurrentPassword,
	getPlatformAccount,
	updatePlatformProfile
} from '$lib/server/identity/platform-account';
import { twoStepStatus } from '$lib/server/identity/platform-two-step';
import { passwordProblem } from '$lib/server/identity/password';
import { isThrottled, recordAttempt, throttleMessage } from '$lib/server/identity/throttle';
import { audit } from '$lib/server/platform-ops/audit';
import {
	getBillingSettings,
	missingForInvoices,
	parseSettingsForm,
	saveBillingSettings
} from '$lib/server/billing/settings';
import { deviceIcon, deviceLabel } from '$lib/device';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	const user = requirePlatformUser(locals);
	const [account, sessions, twoStep, billing] = await Promise.all([
		getPlatformAccount(user.id),
		listPlatformSessions(user.id),
		twoStepStatus(user.id),
		getBillingSettings()
	]);

	return {
		account,
		twoStep,
		billing,
		billingMissing: missingForInvoices(billing),
		idleHours: PLATFORM_IDLE_MS / 3_600_000,
		sessions: sessions.map((s) => ({
			// The id is the token's hash: it cannot be turned back into a cookie.
			id: s.id,
			device: deviceLabel(s.userAgent),
			icon: deviceIcon(s.userAgent),
			ip: s.ip,
			createdAt: s.createdAt,
			lastUsedAt: s.lastUsedAt,
			current: s.id === locals.platformSessionId
		}))
	};
};

export const actions: Actions = {
	/** SymphoKart's own seller details and UPI ID, shared by the whole team. */
	billing: async ({ locals, request }) => {
		const user = requirePlatformUser(locals);
		const { values, errors } = parseSettingsForm(await request.formData());
		if (Object.keys(errors).length) return fail(400, { form: 'billing' as const, values, errors });
		await saveBillingSettings(values, user.id);
		return { form: 'billing' as const, saved: true };
	},

	profile: async ({ locals, request }) => {
		const user = requirePlatformUser(locals);
		const name = String((await request.formData()).get('name') ?? '').trim();
		if (name.length < 2 || name.length > 80) {
			return fail(400, { form: 'profile', name, error: 'Enter your name (2 to 80 characters).' });
		}
		await updatePlatformProfile(user.id, name);
		return { form: 'profile', message: 'Your name is saved.' };
	},

	password: async (event) => {
		const user = requirePlatformUser(event.locals);
		const form = await event.request.formData();
		const current = String(form.get('current') ?? '');
		const next = String(form.get('password') ?? '');
		const confirm = String(form.get('confirm') ?? '');
		const meta = requestMeta(event);

		if (await isThrottled('password', user.email, meta.ip)) {
			return fail(429, { form: 'password', error: throttleMessage('password') });
		}

		const errors: Record<string, string> = {};
		if (!current) errors.current = 'Enter your current password.';
		const pw = passwordProblem(next);
		if (pw) errors.password = pw;
		else if (next !== confirm) errors.confirm = 'The two passwords do not match.';
		else if (next === current) errors.password = 'Choose a password you are not using now.';
		if (Object.keys(errors).length) return fail(400, { form: 'password', errors });

		if (!(await checkCurrentPassword(user.id, current))) {
			await recordAttempt('password', user.email, meta.ip);
			return fail(400, {
				form: 'password',
				errors: { current: 'That is not your current password.' } as Record<string, string>
			});
		}

		const { sessionsEnded } = await changePlatformPassword(
			user.id,
			next,
			event.locals.platformSessionId ?? ''
		);
		return {
			form: 'password',
			message:
				sessionsEnded > 0
					? `Your password is changed. ${sessionsEnded} other session${sessionsEnded === 1 ? ' was' : 's were'} signed out.`
					: 'Your password is changed.'
		};
	},

	revokeSession: async ({ locals, request }) => {
		const user = requirePlatformUser(locals);
		const id = String((await request.formData()).get('id') ?? '');
		if (!/^[0-9a-f]{64}$/.test(id) || id === locals.platformSessionId) {
			return fail(400, { form: 'sessions', error: 'That session cannot be signed out here.' });
		}
		const ended = await revokePlatformSession(user.id, id);
		if (ended) {
			await audit({
				actorType: 'platform',
				actorId: user.id,
				action: 'platform.sessions_revoked',
				metadata: { count: 1 }
			});
		}
		return { form: 'sessions', message: 'That session is signed out.' };
	},

	revokeOthers: async ({ locals }) => {
		const user = requirePlatformUser(locals);
		const ended = await revokeOtherSessionsQuery(user.id, locals.platformSessionId);
		if (ended.length) {
			await audit({
				actorType: 'platform',
				actorId: user.id,
				action: 'platform.sessions_revoked',
				metadata: { count: ended.length }
			});
		}
		return {
			form: 'sessions',
			message: ended.length
				? `Signed out of ${ended.length} other session${ended.length === 1 ? '' : 's'}.`
				: 'There were no other sessions.'
		};
	}
};
