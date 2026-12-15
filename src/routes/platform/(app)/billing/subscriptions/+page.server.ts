import { fail } from '@sveltejs/kit';
import { requirePlatformUser } from '$lib/server/identity/guards';
import {
	listSubscriptions,
	subscriptionCounts,
	SUBSCRIPTION_FILTERS,
	type SubscriptionFilter
} from '$lib/server/billing/subscriptions';
import { emailInvoice, tryIssueInvoice } from '$lib/server/billing/invoices';
import { getBillingSettings, missingForInvoices } from '$lib/server/billing/settings';
import type { Actions, PageServerLoad } from './$types';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const load: PageServerLoad = async ({ url }) => {
	const asked = url.searchParams.get('show') ?? 'all';
	const filter: SubscriptionFilter = (SUBSCRIPTION_FILTERS as readonly string[]).includes(asked)
		? (asked as SubscriptionFilter)
		: 'all';
	const q = (url.searchParams.get('q') ?? '').slice(0, 80);
	const [subscriptions, counts, settings] = await Promise.all([
		listSubscriptions({ filter, q }),
		subscriptionCounts(),
		getBillingSettings()
	]);
	return {
		filter,
		q,
		subscriptions,
		counts,
		settingsMissing: missingForInvoices(settings),
		now: Date.now()
	};
};

export const actions: Actions = {
	/** For a paid subscription whose invoice was not created automatically. */
	createInvoice: async ({ locals, request, url }) => {
		requirePlatformUser(locals);
		const id = String((await request.formData()).get('subscriptionId') ?? '');
		if (!UUID.test(id)) return fail(400, { tone: 'danger' as const, message: 'Unknown payment.' });
		const invoice = await tryIssueInvoice(id);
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
	}
};
