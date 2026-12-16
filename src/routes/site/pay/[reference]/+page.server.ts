import { error } from '@sveltejs/kit';
import QRCode from 'qrcode';
import {
	findSubscriptionByReference,
	upiConfig,
	upiPayUri
} from '$lib/server/billing/subscriptions';
import { durationLabel } from '$lib/plans';
import type { PageServerLoad } from './$types';

/** SK-KAVERISI-7F3K: the shape newPaymentReference makes. */
const REFERENCE = /^SK-[A-Z0-9]{1,8}-[A-Z0-9]{4}$/;

/**
 * Public payment page linked from the payment email. It shows only what the
 * email already says (store name, plan, amount), for a reference that cannot
 * be guessed.
 */
export const load: PageServerLoad = async ({ params, setHeaders }) => {
	if (!REFERENCE.test(params.reference)) error(404, 'This payment link is not valid.');
	const sub = await findSubscriptionByReference(params.reference);
	const upi = await upiConfig();
	if (!sub || !upi) error(404, 'This payment link is not valid.');

	setHeaders({ 'cache-control': 'private, no-store' });
	const uri = upiPayUri({ ...upi, totalPaise: sub.totalPaise, reference: sub.reference });
	return {
		storeName: sub.storeName,
		planLabel: sub.planName ?? durationLabel(sub.months),
		pricePaise: sub.pricePaise,
		discountPaise: sub.discountPaise,
		gstRateBp: sub.gstRateBp,
		gstPaise: sub.gstPaise,
		totalPaise: sub.totalPaise,
		reference: sub.reference,
		paid: sub.status !== 'awaiting_payment',
		upiId: upi.upiId,
		payeeName: upi.payeeName,
		upiUri: uri,
		qrSvg: await QRCode.toString(uri, { type: 'svg', margin: 0, errorCorrectionLevel: 'M' })
	};
};
