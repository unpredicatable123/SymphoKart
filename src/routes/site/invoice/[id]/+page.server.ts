import { error } from '@sveltejs/kit';
import { getInvoiceByKey } from '$lib/server/billing/invoices';
import type { PageServerLoad } from './$types';

/**
 * The merchant's link from the invoice email. The random key in the link is
 * what grants access; a wrong or missing key is a plain 404.
 */
export const load: PageServerLoad = async ({ params, url, setHeaders }) => {
	const invoice = await getInvoiceByKey(params.id, url.searchParams.get('k') ?? '');
	if (!invoice) error(404, 'This invoice link is not valid.');
	setHeaders({ 'cache-control': 'private, no-store', 'x-robots-tag': 'noindex' });
	const { viewKey: _key, ...shown } = invoice;
	return { invoice: shown };
};
