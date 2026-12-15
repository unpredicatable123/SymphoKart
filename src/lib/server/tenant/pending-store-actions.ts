/**
 * "Mark as paid", "Resend payment email", "Resend link" and "Delete" for
 * stores still being onboarded, and confirming or cancelling a renewal. Shared by the dashboard, the stores list and the store page, so
 * the three always behave the same.
 */
import { fail, type RequestEvent } from '@sveltejs/kit';
import { requirePlatformUser } from '$lib/server/identity/guards';
import {
	confirmPayment,
	deletePendingStore,
	resendOwnerInvite,
	resendPaymentRequest
} from './onboarding';
import { cancelRenewal } from '$lib/server/billing/renewals';
import { formatDate } from '$lib/format';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Tone = 'success' | 'info' | 'warning' | 'danger';
const msg = (tone: Tone, message: string) => ({ tone, message });

export async function resendLink(event: RequestEvent, storeId: string) {
	const user = requirePlatformUser(event.locals);
	if (!UUID.test(storeId)) return fail(400, msg('danger', 'Unknown store.'));

	const result = await resendOwnerInvite(storeId, user.id, event.url);
	if (!result.ok) return fail(400, msg('warning', result.reason));
	if (result.delivery === 'failed') {
		return fail(
			502,
			msg('danger', 'A new link was created, but the email could not be sent. Try again shortly.')
		);
	}
	return result.delivery === 'saved'
		? msg(
				'info',
				'New link saved to the dev mailbox (.mail/), because RESEND_API_KEY is not set. Earlier links no longer work.'
			)
		: msg('success', 'A new link is on its way. Earlier links no longer work.');
}

export async function resendPayment(event: RequestEvent, storeId: string) {
	const user = requirePlatformUser(event.locals);
	if (!UUID.test(storeId)) return fail(400, msg('danger', 'Unknown store.'));
	const result = await resendPaymentRequest(storeId, user.id, event.url);
	if (!result.ok) return fail(400, msg('warning', result.reason));
	if (result.delivery === 'failed') {
		return fail(502, msg('danger', 'The payment email could not be sent. Try again shortly.'));
	}
	return result.delivery === 'saved'
		? msg(
				'info',
				'Payment email saved to the dev mailbox (.mail/), because RESEND_API_KEY is not set.'
			)
		: msg('success', 'The payment email is on its way again.');
}

/** UPI transaction IDs (UTR) are 12 digits; allow other bank references too. */
const UPI_TXN = /^[A-Za-z0-9]{8,35}$/;

/** `form` when the caller has already read the body (list pages read the store id from it). */
export async function markPaid(event: RequestEvent, storeId: string, form?: FormData) {
	const user = requirePlatformUser(event.locals);
	if (!UUID.test(storeId)) return fail(400, msg('danger', 'Unknown store.'));
	const txn = String((form ?? (await event.request.formData())).get('upiTransactionId') ?? '')
		.trim()
		.replace(/\s+/g, '');
	if (!UPI_TXN.test(txn)) {
		return fail(400, {
			...msg(
				'danger',
				'Enter the UPI transaction ID (UTR) from the bank or UPI app, e.g. 412345678901.'
			),
			field: 'upiTransactionId' as const,
			storeId
		});
	}

	const result = await confirmPayment(storeId, txn, user.id, event.url);
	if (!result.ok) return fail(400, msg('warning', result.reason));

	const until = `The subscription runs until ${formatDate(result.endsAt)}.`;
	const inv = result.invoice;
	if (result.renewal) {
		const period = `Renewal confirmed: ${formatDate(result.startsAt)} to ${formatDate(result.endsAt)}.${result.reopened ? ' The store is back online; the owner can publish it again.' : ''}`;
		if (!inv)
			return msg(
				'warning',
				`${period} The invoice could not be created: use “Create invoice” on the store’s page.`
			);
		switch (inv.delivery) {
			case 'sent':
				return msg('success', `${period} Invoice ${inv.number} is on its way to the owner.`);
			case 'saved':
				return msg(
					'info',
					`${period} Invoice ${inv.number} was saved to the dev mailbox (.mail/), because RESEND_API_KEY is not set.`
				);
			default:
				return msg(
					'danger',
					`${period} Invoice ${inv.number} was issued, but the email could not be sent: open it from the store’s page to email it again.`
				);
		}
	}
	if (!inv)
		return msg(
			'warning',
			`Payment confirmed. ${until} The invoice could not be created: use “Create invoice” on the store’s page. The setup invite was ${result.inviteDelivery === 'failed' ? 'not sent: use “Resend link”' : 'sent'}.`
		);
	switch (result.inviteDelivery) {
		case 'sent':
			return msg(
				'success',
				`Payment confirmed. ${until} The setup invite and invoice ${inv.number} are on their way to the owner in one email.`
			);
		case 'saved':
			return msg(
				'info',
				`Payment confirmed. ${until} The invite with invoice ${inv.number} was saved to the dev mailbox (.mail/), because RESEND_API_KEY is not set.`
			);
		default:
			return msg(
				'danger',
				`Payment confirmed. ${until} Invoice ${inv.number} was issued, but the email with the invite could not be sent: use “Resend link”, and open the invoice from the store’s page to email it again.`
			);
	}
}

/** Withdraws a renewal nobody has paid for. The store itself stays. */
export async function cancelStoreRenewal(event: RequestEvent, storeId: string) {
	const user = requirePlatformUser(event.locals);
	if (!UUID.test(storeId)) return fail(400, msg('danger', 'Unknown store.'));
	const cancelled = await cancelRenewal(storeId, { type: 'platform', id: user.id });
	if (!cancelled)
		return fail(400, msg('warning', 'This store has no renewal waiting for payment.'));
	return msg(
		'success',
		'The renewal request was cancelled. The store and its current plan stay as they are.'
	);
}

export async function deleteStore(event: RequestEvent, storeId: string) {
	const user = requirePlatformUser(event.locals);
	if (!UUID.test(storeId)) return fail(400, msg('danger', 'Unknown store.'));
	const result = await deletePendingStore(storeId, user.id);
	if (!result.ok) return fail(400, msg('warning', result.reason));
	return {
		...msg('success', `${result.name} was deleted. Its address is free again.`),
		deleted: true
	};
}

const storeIdFrom = async (event: RequestEvent) =>
	String((await event.request.formData()).get('storeId') ?? '');

/** Form actions for list pages, where the store id comes from the form. */
export const pendingStoreActions = {
	resendInvite: async (event: RequestEvent) => resendLink(event, await storeIdFrom(event)),
	resendPayment: async (event: RequestEvent) => resendPayment(event, await storeIdFrom(event)),
	deleteStore: async (event: RequestEvent) => deleteStore(event, await storeIdFrom(event)),
	cancelRenewal: async (event: RequestEvent) => cancelStoreRenewal(event, await storeIdFrom(event)),
	markPaid: async (event: RequestEvent) => {
		const form = await event.request.formData();
		return markPaid(event, String(form.get('storeId') ?? ''), form);
	}
};
