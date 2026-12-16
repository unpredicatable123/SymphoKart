import { json } from '@sveltejs/kit';
import { isSlugTaken, isStoreNameTaken } from '$lib/server/tenant/stores';
import { slugProblem } from '$lib/tenant/host';
import type { RequestHandler } from './$types';

/**
 * Live check for the signup form: is this store name or address free? It says
 * only taken or free, which anyone can already see by opening the address.
 * The form action checks again on submit.
 */
export const GET: RequestHandler = async ({ url }) => {
	const name = (url.searchParams.get('name') ?? '').trim().slice(0, 80);
	const slug = (url.searchParams.get('slug') ?? '').trim().toLowerCase().slice(0, 40);
	const problem = slug ? slugProblem(slug) : null;

	const [nameTaken, slugTaken] = await Promise.all([
		name.length >= 2 ? isStoreNameTaken(name) : false,
		slug && !problem ? isSlugTaken(slug) : false
	]);
	return json(
		{
			name: nameTaken ? 'Another store already has this name. Choose another.' : null,
			slug: problem ?? (slugTaken ? 'This address is taken. Choose another.' : null)
		},
		{ headers: { 'cache-control': 'no-store' } }
	);
};
