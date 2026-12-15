import { requireStore } from '$lib/server/identity/guards';
import type { LayoutServerLoad } from './$types';

/** Every page on a store host belongs to exactly one store, taken from the host. */
export const load: LayoutServerLoad = ({ locals }) => {
	const store = requireStore(locals);
	return { store: { name: store.name, slug: store.slug, status: store.status } };
};
