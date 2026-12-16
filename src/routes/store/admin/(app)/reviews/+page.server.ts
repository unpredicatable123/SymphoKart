import { fail } from '@sveltejs/kit';
import { requireMerchant } from '$lib/server/identity/guards';
import { canAccess } from '$lib/identity/merchant-access';
import {
	hideReview,
	listStoreReviews,
	readReviewFilter,
	replyToReview,
	showReview
} from '$lib/server/commerce/reviews';
import { reviewLinks } from '$lib/server/flow/catalog';
import { readHideReason, readReplyForm } from '$lib/commerce/review';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
	const { store, user } = requireMerchant(locals);
	const filter = readReviewFilter(url.searchParams);
	const list = await listStoreReviews(store.id, filter);
	return {
		...list,
		reviews: list.reviews.map((r) => ({
			...r,
			links: reviewLinks({ id: r.id, hidden: !!r.hiddenAt, reply: r.reply }, user.access)
		})),
		filter,
		// Order links only for people who can open orders.
		canOpenOrders: canAccess(user.access, 'orders')
	};
};

async function target(locals: App.Locals, request: Request) {
	const { store, user } = requireMerchant(locals);
	const form = await request.formData();
	return { store, user, form, id: String(form.get('id') ?? '') };
}

const notFound = () => fail(404, { message: 'That review was not found.' });

export const actions: Actions = {
	hide: async ({ locals, request }) => {
		const { store, user, form, id } = await target(locals, request);
		if (!(await hideReview(store.id, user.id, id, readHideReason(form)))) return notFound();
		return {
			done: 'Review hidden. Shoppers no longer see it, and it no longer counts in the rating.'
		};
	},
	show: async ({ locals, request }) => {
		const { store, user, id } = await target(locals, request);
		if (!(await showReview(store.id, user.id, id))) return notFound();
		return { done: 'Review shown again.' };
	},
	reply: async ({ locals, request }) => {
		const { store, user, form, id } = await target(locals, request);
		const reply = readReplyForm(form);
		if (!(await replyToReview(store.id, user.id, id, reply))) return notFound();
		return { done: reply ? 'Reply posted under the review.' : 'Reply removed.' };
	}
};
