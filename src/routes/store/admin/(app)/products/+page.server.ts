import { requireMerchant } from '$lib/server/identity/guards';
import { categoryOptions } from '$lib/server/commerce/categories';
import { listProducts } from '$lib/server/commerce/products';
import { mainImages } from '$lib/server/commerce/images';
import { PRODUCT_STATUSES, type ProductStatus } from '$lib/commerce/product-input';
import type { PageServerLoad } from './$types';

const UUID = /^[0-9a-f-]{36}$/i;

export const load: PageServerLoad = async ({ locals, url }) => {
	const { store } = requireMerchant(locals);
	const q = (url.searchParams.get('q') ?? '').trim().slice(0, 100);
	const statusParam = url.searchParams.get('status') ?? '';
	const status = (PRODUCT_STATUSES as readonly string[]).includes(statusParam)
		? (statusParam as ProductStatus)
		: null;
	const categoryParam = url.searchParams.get('category') ?? '';
	const categoryId = UUID.test(categoryParam) ? categoryParam : null;
	const page = Math.max(1, Number(url.searchParams.get('page')) || 1);

	const [list, categories] = await Promise.all([
		listProducts(store.id, { q, status, categoryId, page }),
		categoryOptions(store.id)
	]);
	const images = await mainImages(
		store.id,
		list.rows.map((r) => r.id)
	);
	const rows = list.rows.map((r) => ({ ...r, image: images.get(r.id) ?? null }));
	return {
		...list,
		rows,
		categories,
		filters: { q, status: status ?? '', category: categoryId ?? '' }
	};
};
