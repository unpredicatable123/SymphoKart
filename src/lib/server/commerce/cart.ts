/**
 * Shopping carts. A cart belongs to one browser (the sk_cart cookie holds a
 * random token; only its hash is stored) and to one store. Prices, stock
 * and availability are always read fresh from the catalog: nothing the
 * browser sends about a product is trusted.
 */
import type { Cookies } from '@sveltejs/kit';
import { and, asc, eq, sql } from 'drizzle-orm';
import { dev } from '$app/environment';
import { db } from '$lib/server/db';
import { cartItems, carts, products, productVariants } from '$lib/server/db/schema-store';
import { generateToken, hashToken, DAY_MS } from '$lib/server/identity/tokens';
import { mainImages } from './images';
import { takeInvite } from '$lib/server/offers/invite-cookie';
import { variantLabel } from '$lib/commerce/cart';

const COOKIE = 'sk_cart';
const TTL_MS = 30 * DAY_MS;
export const MAX_LINE_QUANTITY = 999;
export const MAX_CART_LINES = 50;

function setCookie(cookies: Cookies, token: string) {
	cookies.set(COOKIE, token, {
		path: '/',
		httpOnly: true,
		sameSite: 'lax',
		secure: !dev,
		expires: new Date(Date.now() + TTL_MS)
	});
}

async function findCartId(storeId: string, cookies: Cookies): Promise<string | null> {
	const token = cookies.get(COOKIE);
	if (!token) return null;
	const [row] = await db
		.select({ id: carts.id })
		.from(carts)
		.where(and(eq(carts.storeId, storeId), eq(carts.tokenHash, hashToken(token))))
		.limit(1);
	return row?.id ?? null;
}

async function ensureCartId(storeId: string, cookies: Cookies): Promise<string> {
	const existing = await findCartId(storeId, cookies);
	if (existing) return existing;
	const token = generateToken();
	const [row] = await db
		.insert(carts)
		// A friend's invite link saved its code for the first cart.
		.values({ storeId, tokenHash: hashToken(token), couponCode: takeInvite(cookies) })
		.returning({ id: carts.id });
	setCookie(cookies, token);
	return row!.id;
}

/** Number of items, for the header badge. */
export async function cartCount(storeId: string, cookies: Cookies): Promise<number> {
	const token = cookies.get(COOKIE);
	if (!token) return 0;
	const [row] = await db
		.select({ n: sql<number>`coalesce(sum(${cartItems.quantity}), 0)`.mapWith(Number) })
		.from(cartItems)
		.innerJoin(carts, and(eq(carts.storeId, cartItems.storeId), eq(carts.id, cartItems.cartId)))
		.where(and(eq(carts.storeId, storeId), eq(carts.tokenHash, hashToken(token))));
	return row?.n ?? 0;
}

export type AddResult = { ok: true } | { ok: false; error: string };

export async function addToCart(
	storeId: string,
	cookies: Cookies,
	variantId: string,
	quantity: number
): Promise<AddResult> {
	if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_LINE_QUANTITY) {
		return { ok: false, error: 'Choose a quantity between 1 and 999.' };
	}
	// The variant must belong to this store and to a product on sale.
	const [variant] = await db
		.select({
			id: productVariants.id,
			stock: productVariants.stock,
			track: productVariants.trackInventory,
			moq: products.moq
		})
		.from(productVariants)
		.innerJoin(
			products,
			and(eq(products.storeId, productVariants.storeId), eq(products.id, productVariants.productId))
		)
		.where(
			and(
				eq(productVariants.storeId, storeId),
				eq(productVariants.id, variantId),
				eq(products.status, 'active')
			)
		)
		.limit(1);
	if (!variant) return { ok: false, error: 'This item is no longer available.' };
	if (variant.track && variant.stock <= 0)
		return { ok: false, error: 'This item is out of stock.' };

	const cartId = await ensureCartId(storeId, cookies);
	const [counted] = await db
		.select({ lines: sql<number>`count(*)`.mapWith(Number) })
		.from(cartItems)
		.where(and(eq(cartItems.storeId, storeId), eq(cartItems.cartId, cartId)));
	if ((counted?.lines ?? 0) >= MAX_CART_LINES) {
		const [already] = await db
			.select({ q: cartItems.quantity })
			.from(cartItems)
			.where(and(eq(cartItems.cartId, cartId), eq(cartItems.variantId, variantId)));
		if (!already)
			return { ok: false, error: 'Your cart is full. Check out or remove something first.' };
	}

	await db.batch([
		db
			.insert(cartItems)
			.values({ storeId, cartId, variantId, quantity: Math.max(quantity, variant.moq) })
			.onConflictDoUpdate({
				target: [cartItems.cartId, cartItems.variantId],
				set: { quantity: sql`least(${cartItems.quantity} + ${quantity}, ${MAX_LINE_QUANTITY})` }
			}),
		db
			.update(carts)
			.set({ updatedAt: new Date() })
			.where(and(eq(carts.storeId, storeId), eq(carts.id, cartId)))
	]);
	return { ok: true };
}

/** Sets a line's quantity; 0 removes it. Only touches this browser's cart in this store. */
export async function setCartQuantity(
	storeId: string,
	cookies: Cookies,
	variantId: string,
	quantity: number
) {
	const cartId = await findCartId(storeId, cookies);
	if (!cartId) return;
	const line = and(
		eq(cartItems.storeId, storeId),
		eq(cartItems.cartId, cartId),
		eq(cartItems.variantId, variantId)
	);
	if (!Number.isInteger(quantity) || quantity <= 0) {
		await db.delete(cartItems).where(line);
	} else {
		await db
			.update(cartItems)
			.set({ quantity: Math.min(quantity, MAX_LINE_QUANTITY) })
			.where(line);
	}
}

/** The coupon code saved on this browser's cart, if any. */
export async function cartCoupon(storeId: string, cookies: Cookies): Promise<string | null> {
	const token = cookies.get(COOKIE);
	if (!token) return null;
	const [row] = await db
		.select({ code: carts.couponCode })
		.from(carts)
		.where(and(eq(carts.storeId, storeId), eq(carts.tokenHash, hashToken(token))))
		.limit(1);
	return row?.code ?? null;
}

/** Saves or clears the coupon code on this browser's cart. Needs a cart with items. */
export async function setCartCoupon(storeId: string, cookies: Cookies, code: string | null) {
	const cartId = await findCartId(storeId, cookies);
	if (!cartId) return false;
	await db
		.update(carts)
		.set({ couponCode: code, updatedAt: new Date() })
		.where(and(eq(carts.storeId, storeId), eq(carts.id, cartId)));
	return true;
}

export async function clearCart(storeId: string, cookies: Cookies) {
	const cartId = await findCartId(storeId, cookies);
	if (cartId) await db.delete(carts).where(and(eq(carts.storeId, storeId), eq(carts.id, cartId)));
	cookies.delete(COOKIE, { path: '/', secure: !dev });
}

export type CartLine = {
	variantId: string;
	productId: string;
	categoryId: string | null;
	productSlug: string;
	name: string;
	variantLabel: string;
	sku: string;
	hsnSac: string;
	gstRateBp: number;
	image: string | null;
	unitPricePaise: number;
	mrpPaise: number | null;
	quantity: number;
	moq: number;
	/** Most that can be bought now; null when stock is not tracked. */
	maxQuantity: number | null;
	/** Why this line cannot be checked out as it is, if it cannot. */
	problem: string | null;
};

export async function readCart(storeId: string, cookies: Cookies): Promise<CartLine[]> {
	const cartId = await findCartId(storeId, cookies);
	if (!cartId) return [];
	const rows = await db
		.select({
			variantId: cartItems.variantId,
			quantity: cartItems.quantity,
			productId: products.id,
			categoryId: products.categoryId,
			productSlug: products.slug,
			name: products.name,
			status: products.status,
			options: products.options,
			hsnSac: products.hsnSac,
			gstRateBp: products.gstRateBp,
			moq: products.moq,
			sku: productVariants.sku,
			optionValues: productVariants.optionValues,
			unitPricePaise: productVariants.pricePaise,
			mrpPaise: productVariants.mrpPaise,
			stock: productVariants.stock,
			track: productVariants.trackInventory
		})
		.from(cartItems)
		.innerJoin(
			productVariants,
			and(
				eq(productVariants.storeId, cartItems.storeId),
				eq(productVariants.id, cartItems.variantId)
			)
		)
		.innerJoin(
			products,
			and(eq(products.storeId, productVariants.storeId), eq(products.id, productVariants.productId))
		)
		.where(and(eq(cartItems.storeId, storeId), eq(cartItems.cartId, cartId)))
		.orderBy(asc(cartItems.createdAt));

	const images = await mainImages(storeId, [...new Set(rows.map((r) => r.productId))]);

	return rows.map((r) => {
		const maxQuantity = r.track ? Math.max(0, r.stock) : null;
		let problem: string | null = null;
		if (r.status !== 'active') problem = 'No longer available. Please remove it.';
		else if (maxQuantity === 0) problem = 'Out of stock. Please remove it.';
		else if (maxQuantity != null && r.quantity > maxQuantity)
			problem = `Only ${maxQuantity} left. Lower the quantity to continue.`;
		else if (r.quantity < r.moq) problem = `The minimum order is ${r.moq}.`;
		return {
			variantId: r.variantId,
			productId: r.productId,
			categoryId: r.categoryId,
			productSlug: r.productSlug,
			name: r.name,
			variantLabel: variantLabel(r.options, r.optionValues),
			sku: r.sku,
			hsnSac: r.hsnSac,
			gstRateBp: r.gstRateBp,
			image: images.get(r.productId) ?? null,
			unitPricePaise: r.unitPricePaise,
			mrpPaise: r.mrpPaise && r.mrpPaise > r.unitPricePaise ? r.mrpPaise : null,
			quantity: r.quantity,
			moq: r.moq,
			maxQuantity,
			problem
		};
	});
}
