/**
 * Support access (README core rule 5): the SymphoKart team asks to look
 * inside a store, the store owner approves or declines, and approved access
 * is read-only and ends by itself. Pure rules, shared by server and pages.
 */

/** How long approved access can last, in hours. */
export const SUPPORT_DURATIONS = [1, 4, 24, 72] as const;
export type SupportDuration = (typeof SUPPORT_DURATIONS)[number];

/** A request the owner has not answered in this long can no longer be approved. */
export const PENDING_TTL_HOURS = 72;

/** A support session's token must be claimed this soon after it is made. */
export const ENTRY_TTL_MS = 60 * 1000;

export const REASON_MIN = 10;
export const REASON_MAX = 500;

export type SupportStoredStatus = 'pending' | 'approved' | 'declined' | 'cancelled' | 'ended';
export type SupportStatus =
	'pending' | 'active' | 'expired' | 'unanswered' | 'declined' | 'cancelled' | 'ended';

const HOUR = 60 * 60 * 1000;

export function durationText(hours: number): string {
	if (hours % 24 === 0) {
		const days = hours / 24;
		return `${days} day${days === 1 ? '' : 's'}`;
	}
	return `${hours} hour${hours === 1 ? '' : 's'}`;
}

export const isSupportDuration = (n: number): n is SupportDuration =>
	(SUPPORT_DURATIONS as readonly number[]).includes(n);

/** What a request means now: stored status plus the clock. */
export function supportStatus(
	r: { status: SupportStoredStatus; createdAt: Date | string; expiresAt: Date | string | null },
	now: number
): SupportStatus {
	if (r.status === 'pending') {
		return new Date(r.createdAt).getTime() + PENDING_TTL_HOURS * HOUR > now
			? 'pending'
			: 'unanswered';
	}
	if (r.status === 'approved') {
		return r.expiresAt && new Date(r.expiresAt).getTime() > now ? 'active' : 'expired';
	}
	return r.status;
}

export const SUPPORT_STATUS_LABEL: Record<SupportStatus, string> = {
	pending: 'Waiting for owner',
	active: 'Access open',
	expired: 'Access ended',
	unanswered: 'Not answered',
	declined: 'Declined',
	cancelled: 'Cancelled',
	ended: 'Ended early'
};

export const SUPPORT_STATUS_TONE: Record<
	SupportStatus,
	'success' | 'warning' | 'danger' | 'neutral' | 'info' | 'live'
> = {
	pending: 'warning',
	active: 'live',
	expired: 'neutral',
	unanswered: 'neutral',
	declined: 'danger',
	cancelled: 'neutral',
	ended: 'neutral'
};

/** Reason and duration from Sympho Admin's request form. */
export function parseSupportRequest(
	form: FormData
):
	| { ok: true; value: { storeId: string; reason: string; durationHours: SupportDuration } }
	| { ok: false; errors: Record<string, string>; values: Record<string, string> } {
	const storeId = String(form.get('storeId') ?? '').trim();
	const reason = String(form.get('reason') ?? '')
		.replace(/\s+/g, ' ')
		.trim();
	const durationRaw = String(form.get('durationHours') ?? '');
	const duration = Number(durationRaw);
	const errors: Record<string, string> = {};

	if (!/^[0-9a-f-]{36}$/i.test(storeId)) errors.storeId = 'Choose a store.';
	if (reason.length < REASON_MIN)
		errors.reason = `Say why you need access, so the owner can decide (at least ${REASON_MIN} characters).`;
	else if (reason.length > REASON_MAX)
		errors.reason = `Keep the reason under ${REASON_MAX} characters.`;
	if (!isSupportDuration(duration)) errors.durationHours = 'Choose how long you need access.';

	if (Object.keys(errors).length) {
		return { ok: false, errors, values: { storeId, reason, durationHours: durationRaw } };
	}
	return { ok: true, value: { storeId, reason, durationHours: duration as SupportDuration } };
}
