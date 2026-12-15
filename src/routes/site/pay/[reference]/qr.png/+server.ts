import { error } from '@sveltejs/kit';
import QRCode from 'qrcode';
import {
	findSubscriptionByReference,
	upiConfig,
	upiPayUri
} from '$lib/server/billing/subscriptions';
import type { RequestHandler } from './$types';

const REFERENCE = /^SK-[A-Z0-9]{1,8}-[A-Z0-9]{4}$/;

/** The UPI QR as a PNG, for the payment email (email clients do not show SVG). */
export const GET: RequestHandler = async ({ params }) => {
	if (!REFERENCE.test(params.reference)) error(404, 'Not found');
	const sub = await findSubscriptionByReference(params.reference);
	const upi = await upiConfig();
	if (!sub || !upi || sub.status !== 'awaiting_payment') error(404, 'Not found');

	const png = await QRCode.toBuffer(
		upiPayUri({ ...upi, totalPaise: sub.totalPaise, reference: sub.reference }),
		{ type: 'png', width: 440, margin: 1, errorCorrectionLevel: 'M' }
	);
	return new Response(new Uint8Array(png), {
		headers: { 'content-type': 'image/png', 'cache-control': 'private, max-age=600' }
	});
};
