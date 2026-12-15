import { fail } from '@sveltejs/kit';
import QRCode from 'qrcode';
import { requirePlatformUser } from '$lib/server/identity/guards';
import { hasEncryptionKey } from '$lib/server/crypto';
import { checkCurrentPassword } from '$lib/server/identity/platform-account';
import {
	confirmTwoStepSetup,
	disableTwoStep,
	pendingTwoStepSecret,
	regenerateBackupCodes,
	startTwoStepSetup,
	twoStepStatus
} from '$lib/server/identity/platform-two-step';
import { requestMeta } from '$lib/server/identity/platform';
import { otpauthUri } from '$lib/server/identity/totp';
import { isThrottled, recordAttempt, throttleMessage } from '$lib/server/identity/throttle';
import type { Actions, PageServerLoad } from './$types';

/** The secret grouped in fours, for typing into an app by hand. */
const grouped = (secret: string) => secret.match(/.{1,4}/g)?.join(' ') ?? secret;

export const load: PageServerLoad = async ({ locals }) => {
	const user = requirePlatformUser(locals);
	if (!hasEncryptionKey()) {
		return { keyMissing: true as const, status: null, setup: null };
	}

	const status = await twoStepStatus(user.id);
	let setup = null;
	if (status.pending) {
		const secret = await pendingTwoStepSecret(user.id);
		if (secret) {
			const uri = otpauthUri(secret, user.email);
			setup = {
				secret: grouped(secret),
				qrSvg: await QRCode.toString(uri, { type: 'svg', margin: 0, errorCorrectionLevel: 'M' })
			};
		}
	}
	return { keyMissing: false as const, status, setup };
};

export const actions: Actions = {
	start: async ({ locals }) => {
		const user = requirePlatformUser(locals);
		if (!hasEncryptionKey())
			return fail(500, { error: 'ENCRYPTION_KEY is not set on the server.' });
		const status = await twoStepStatus(user.id);
		if (status.enabledAt) return fail(400, { error: 'Two-step login is already on.' });
		await startTwoStepSetup(user.id);
		return {};
	},

	confirm: async (event) => {
		const user = requirePlatformUser(event.locals);
		const meta = requestMeta(event);
		if (await isThrottled('two_step', user.email, meta.ip)) {
			return fail(429, { error: throttleMessage('two_step') });
		}
		const code = String((await event.request.formData()).get('code') ?? '');
		const codes = await confirmTwoStepSetup(user.id, code);
		if (!codes) {
			await recordAttempt('two_step', user.email, meta.ip);
			return fail(400, {
				error: 'That code is not right. Check the time on your phone and try the newest code.'
			});
		}
		return { backupCodes: codes, enabled: true };
	},

	regenerate: async (event) => {
		const user = requirePlatformUser(event.locals);
		const check = await passwordCheck(event, user);
		if (check) return check;
		const status = await twoStepStatus(user.id);
		if (!status.enabledAt) return fail(400, { error: 'Two-step login is off.' });
		return { backupCodes: await regenerateBackupCodes(user.id), enabled: false };
	},

	disable: async (event) => {
		const user = requirePlatformUser(event.locals);
		const check = await passwordCheck(event, user);
		if (check) return check;
		await disableTwoStep(user.id);
		return { message: 'Two-step login is off. Your password alone now signs you in.' };
	}
};

/** Turning off or replacing codes needs the password again. */
async function passwordCheck(
	event: Parameters<Actions[string]>[0],
	user: { id: string; email: string }
) {
	const meta = requestMeta(event);
	if (await isThrottled('password', user.email, meta.ip)) {
		return fail(429, { error: throttleMessage('password') });
	}
	const password = String((await event.request.formData()).get('password') ?? '');
	if (!(await checkCurrentPassword(user.id, password))) {
		await recordAttempt('password', user.email, meta.ip);
		return fail(400, { error: 'That is not your current password.' });
	}
	return null;
}
