import { error, fail, redirect } from '@sveltejs/kit';
import { requirePlatformUser } from '$lib/server/identity/guards';
import { getStoreForPlatform, setStoreStatus } from '$lib/server/tenant/stores';
import {
	cancelStoreRenewal,
	deleteStore,
	markPaid,
	resendLink,
	resendPayment
} from '$lib/server/tenant/pending-store-actions';
import { paymentPageUrl } from '$lib/server/billing/subscriptions';
import {
	emailInvoice,
	invoiceForSubscription,
	tryIssueInvoice
} from '$lib/server/billing/invoices';
import { durationLabel } from '$lib/plans';
import { listActivity } from '$lib/server/platform-ops/activity';
import { storeDisplayHost, storeUrl } from '$lib/server/tenant/urls';
import type { Actions, PageServerLoad } from './$types';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const load: PageServerLoad = async ({ params, url }) => {
	if (!UUID.test(params.id)) error(404, 'Store not found');
	const [detail, activity] = await Promise.all([
		getStoreForPlatform(params.id),
		listActivity({ storeId: params.id, limit: 10 })
	]);
	if (!detail) error(404, 'Store not found');
	const invoice = detail.subscription ? await invoiceForSubscription(detail.subscription.id) : null;

	return {
		...detail,
		host: storeDisplayHost(detail.store.slug),
		storefrontUrl: storeUrl(url, detail.store.slug),
		onboarded: url.searchParams.get('onboarded'),
		planLabel: detail.subscription
			? (detail.subscription.planName ?? durationLabel(detail.subscription.months))
			: null,
		paymentPageUrl: detail.subscription
			? paymentPageUrl(url, detail.subscription.paymentReference)
			: null,
		invoice: invoice ? { id: invoice.id, number: invoice.number } : null,
		activity: activity.entries
	};
};

export const actions: Actions = {
	resendInvite: (event) => resendLink(event, event.params.id),
	resendPayment: (event) => resendPayment(event, event.params.id),
	markPaid: (event) => markPaid(event, event.params.id),
	cancelRenewal: (event) => cancelStoreRenewal(event, event.params.id),

	deleteStore: async (event) => {
		const result = await deleteStore(event, event.params.id);
		if ('deleted' in result) redirect(303, '/stores?deleted=1');
		return result;
	},

	/**
	 * Stores go offline only automatically, when the subscription ends
	 * (Billing, Phase 4). This brings back a store that is already offline.
	 */
	/** For a paid subscription whose invoice was not created automatically. */
	createInvoice: async ({ params, locals, url }) => {
		requirePlatformUser(locals);
		if (!UUID.test(params.id)) return fail(404);
		// The subscription comes from the store, never from the form.
		const detail = await getStoreForPlatform(params.id);
		const sub = detail?.subscription;
		if (!sub || sub.status === 'awaiting_payment')
			return fail(409, {
				tone: 'danger' as const,
				message: 'This store has no paid subscription.'
			});
		const invoice = await tryIssueInvoice(sub.id);
		if (!invoice)
			return fail(500, {
				tone: 'danger' as const,
				message: 'The invoice could not be created. Try again shortly.'
			});
		const delivery = await emailInvoice(invoice, url);
		return delivery === 'failed'
			? {
					tone: 'warning' as const,
					message: `Invoice ${invoice.number} was created, but the email could not be sent. Open it to send it again.`
				}
			: {
					tone: 'success' as const,
					message: `Invoice ${invoice.number} was created and ${delivery === 'sent' ? 'emailed to the owner' : 'saved to the dev mailbox (.mail/)'}.`
				};
	},

	reinstate: async ({ params, locals }) => {
		const user = requirePlatformUser(locals);
		if (!UUID.test(params.id)) return fail(404);
		await setStoreStatus(params.id, 'setup', user.id);
		return { message: 'The store is back online.', tone: 'success' as const };
	}
};
