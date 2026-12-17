/** What can be done with a product, an offer and a review right now. */
import type { Link } from '$lib/links';
import type { MerchantAccess } from '$lib/identity/merchant-access';
import { REVIEW_LIMITS } from '$lib/commerce/review';
import { act, forAccess, open } from './links';

export function productLinks(
	p: { id: string; name: string; slug: string; status: 'active' | 'draft' | 'archived' },
	storeLive: boolean,
	access: MerchantAccess | null
): Link[] {
	const at = `/admin/products/${p.id}`;
	const links: Link[] = [];
	if (p.status !== 'active')
		links.push(
			act('activate', 'Make active', `${at}?/status`, {
				tone: 'primary',
				icon: 'visibility',
				data: { status: 'active' }
			})
		);
	if (p.status === 'active' && storeLive)
		links.push(
			open('view', 'View in store', `/products/${p.slug}`, {
				icon: 'open_in_new',
				external: true,
				reload: true
			})
		);
	if (p.status !== 'archived')
		links.push(
			act('archive', 'Archive', `${at}?/status`, {
				icon: 'archive',
				data: { status: 'archived' }
			})
		);
	links.push(
		act('delete', 'Delete', `${at}?/delete`, {
			tone: 'destructive',
			icon: 'delete',
			confirm: `Delete “${p.name}” and all its variants? This cannot be undone. Archive it instead to keep it for your records.`
		})
	);
	return forAccess(links, access);
}

export function offerLinks(
	o: { id: string; active: boolean },
	access: MerchantAccess | null
): Link[] {
	return forAccess(
		[
			open('edit', 'Edit', `/admin/offers/${o.id}`),
			act('toggle', o.active ? 'Switch off' : 'Switch on', '/admin/offers?/toggle', {
				data: { id: o.id, active: o.active ? 'false' : 'true' }
			})
		],
		access
	);
}

export function reviewLinks(
	r: { id: string; hidden: boolean; reply: string | null },
	access: MerchantAccess | null
): Link[] {
	const data = { id: r.id };
	const links: Link[] = [
		act('reply', r.reply ? 'Edit reply' : 'Reply', '/admin/reviews?/reply', {
			icon: 'reply',
			data,
			fields: [
				{
					name: 'reply',
					label: 'Public reply',
					type: 'textarea',
					value: r.reply ?? '',
					maxlength: REVIEW_LIMITS.reply,
					hint: 'Shown under the review on the product page. Leave empty to remove your reply.'
				}
			]
		})
	];
	if (r.hidden)
		links.push(act('show', 'Show again', '/admin/reviews?/show', { icon: 'visibility', data }));
	else
		links.push(
			act('hide', 'Hide', '/admin/reviews?/hide', {
				tone: 'destructive',
				icon: 'visibility_off',
				data,
				hint: 'Hide reviews that are abusive, spam or share personal details. Honest bad reviews build trust; a reply usually works better.',
				fields: [
					{
						name: 'reason',
						label: 'Reason (optional, only you see it)',
						type: 'text',
						maxlength: REVIEW_LIMITS.reason,
						placeholder: 'Abusive language'
					}
				]
			})
		);
	return forAccess(links, access);
}
