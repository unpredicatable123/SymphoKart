import { fail } from '@sveltejs/kit';
import { requireMerchant } from '$lib/server/identity/guards';
import {
	categoryNameProblem,
	createCategory,
	deleteCategory,
	listCategories,
	renameCategory
} from '$lib/server/commerce/categories';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	const { store } = requireMerchant(locals);
	return { categories: await listCategories(store.id) };
};

const name = (form: FormData) =>
	String(form.get('name') ?? '')
		.trim()
		.replace(/\s+/g, ' ');
const id = (form: FormData) => String(form.get('id') ?? '');

export const actions: Actions = {
	create: async ({ request, locals }) => {
		const { store, user } = requireMerchant(locals);
		const n = name(await request.formData());
		const problem = categoryNameProblem(n);
		if (problem) return fail(400, { create: { name: n, error: problem } });
		const result = await createCategory(store.id, user.id, n);
		if (!result.ok) return fail(400, { create: { name: n, error: result.error } });
		return { created: n, id: result.id };
	},

	rename: async ({ request, locals }) => {
		const { store, user } = requireMerchant(locals);
		const form = await request.formData();
		const n = name(form);
		const categoryId = id(form);
		const problem = categoryNameProblem(n);
		if (problem) return fail(400, { rename: { id: categoryId, error: problem } });
		const result = await renameCategory(store.id, user.id, categoryId, n);
		if (!result.ok) return fail(400, { rename: { id: categoryId, error: result.error } });
		return { renamed: categoryId };
	},

	delete: async ({ request, locals }) => {
		const { store, user } = requireMerchant(locals);
		await deleteCategory(store.id, user.id, id(await request.formData()));
		return { deleted: true };
	}
};
