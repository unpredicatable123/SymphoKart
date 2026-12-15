import type { getOrder } from './orders';

type Full = NonNullable<Awaited<ReturnType<typeof getOrder>>>;

/** What a shopper's page may receive: no token hash or gateway ids. */
export function shopperView({ order, items }: Full) {
	const {
		accessTokenHash: _hash,
		razorpayOrderId: _rzpOrder,
		razorpayPaymentId: _rzpPayment,
		customerUserId: _customer,
		...rest
	} = order;
	return {
		order: rest,
		items: items.map(({ productId: _p, variantId: _v, storeId: _s, orderId: _o, ...i }) => i)
	};
}
