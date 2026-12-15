import { json } from '@sveltejs/kit';
import { requirePlatformUser } from '$lib/server/identity/guards';
import { isSlugTaken, isStoreNameTaken } from '$lib/server/tenant/stores';
import { slugProblem } from '$lib/tenant/host';
import type { RequestHandler } from './$types';

/**
 * Live check for the Onboard merchant form: is this store name or address
 * free? Sympho Admin only (the hook signs everyone else out of (app)).
 * The form action checks again on submit, so this is a convenience.
 */
export const GET: RequestHandler = async ({ url, locals }) => {
	requirePlatformUser(locals);
	const name = (url.searchParams.get('name') ?? '').trim().slice(0, 80);
	const slug = (url.searchParams.get('slug') ?? '').trim().toLowerCase().slice(0, 40);

	const [nameTaken, slugTaken] = await Promise.all([
		name.length >= 2 ? isStoreNameTaken(name) : false,
		slug && !slugProblem(slug) ? isSlugTaken(slug) : false
	]);
	return json(
		{
			name: nameTaken ? 'This store name is already taken. Choose another name.' : null,
			slug: slug
				? (slugProblem(slug) ??
					(slugTaken ? 'This address is already taken by another store. Choose another.' : null))
				: null
		},
		{ headers: { 'cache-control': 'no-store' } }
	);
};
