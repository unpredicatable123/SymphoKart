import { error, fail } from '@sveltejs/kit';
import { requirePlatformUser } from '$lib/server/identity/guards';
import { emailInvoice, getInvoice, invoiceViewUrl } from '$lib/server/billing/invoices';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params, url }) => {
	const invoice = await getInvoice(params.id);
	if (!invoice) error(404, 'Invoice not found');
	const { viewKey: _key, ...shown } = invoice;
	return { invoice: shown, merchantUrl: invoiceViewUrl(url, invoice) };
};

export const actions: Actions = {
	resend: async ({ locals, params, url }) => {
		const user = requirePlatformUser(locals);
		const invoice = await getInvoice(params.id);
		if (!invoice) error(404, 'Invoice not found');
		const delivery = await emailInvoice(invoice, url, user.id);
		if (delivery === 'failed')
			return fail(502, { ok: false, message: 'The email could not be sent. Try again shortly.' });
		return {
			ok: true,
			message:
				delivery === 'sent'
					? `Emailed to ${invoice.buyer.email}.`
					: 'Saved to the dev mailbox (.mail/), because RESEND_API_KEY is not set.'
		};
	}
};
