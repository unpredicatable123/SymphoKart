import type { getOrder } from './orders';

type Full = NonNullable<Awaited<ReturnType<typeof getOrder>>>;

/** What a shopper's page may receive: no token hash or gateway ids. */
export function shopperView({ order, items }: Full) {
	const {
		accessTokenHash: _hash,
		razorpayOrderId: _rzpOrder,
		razorpayPaymentId: _rzpPayment,
		customerUserId: _customer,
		paymentReference: _ref,
		...rest
	} = order;
	return {
		order: rest,
		items: items.map(({ productId: _p, variantId: _v, storeId: _s, orderId: _o, ...i }) => i)
	};
}

/** A refund as a shopper may see it: no gateway ids or staff ids. */
export function shopperRefund<R extends object>(
	r: R
): Omit<R, 'razorpayRefundId' | 'createdByMerchantUserId'> {
	const {
		razorpayRefundId: _rzp,
		createdByMerchantUserId: _by,
		...rest
	} = r as R & { razorpayRefundId?: unknown; createdByMerchantUserId?: unknown };
	return rest;
}
