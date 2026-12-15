/**
 * "Resend link" and "Delete" for stores whose owner has not accepted the
 * invite. Shared by the dashboard, the stores list and the store page, so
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

export async function markPaid(event: RequestEvent, storeId: string) {
	const user = requirePlatformUser(event.locals);
	if (!UUID.test(storeId)) return fail(400, msg('danger', 'Unknown store.'));
	const txn = String((await event.request.formData()).get('upiTransactionId') ?? '')
		.trim()
		.replace(/\s+/g, '');
	if (!UPI_TXN.test(txn)) {
		return fail(400, {
			...msg(
				'danger',
				'Enter the UPI transaction ID (UTR) from the bank or UPI app, e.g. 412345678901.'
			),
			field: 'upiTransactionId' as const
		});
	}

	const result = await confirmPayment(storeId, txn, user.id, event.url);
	if (!result.ok) return fail(400, msg('warning', result.reason));

	const until = `The subscription runs until ${formatDate(result.endsAt)}.`;
	const inv = result.invoice;
	if (!inv)
		return msg(
			'warning',
			`Payment confirmed. ${until} The invoice could not be created: create it from Billing → Subscriptions. The setup invite was ${result.inviteDelivery === 'failed' ? 'not sent: use “Resend link”' : 'sent'}.`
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
				`Payment confirmed. ${until} Invoice ${inv.number} was issued, but the email with the invite could not be sent: use “Resend link”, and send the invoice from Billing → Subscriptions.`
			);
	}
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
	deleteStore: async (event: RequestEvent) => deleteStore(event, await storeIdFrom(event))
};
