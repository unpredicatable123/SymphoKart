import { error, fail } from '@sveltejs/kit';
import QRCode from 'qrcode';
import { requireMerchant } from '$lib/server/identity/guards';
import {
	cancelRenewal,
	merchantSubscription,
	RenewalError,
	requestRenewal
} from '$lib/server/billing/renewals';
import { activePlans } from '$lib/server/billing/plans';
import { upiConfig, upiPayUri } from '$lib/server/billing/subscriptions';
import type { Actions, PageServerLoad } from './$types';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** SymphoKart's bill is the owner's business: never staff, never a support visit. */
function owner(locals: App.Locals) {
	const { store, user } = requireMerchant(locals);
	if (user.access !== 'owner' || locals.supportViewer)
		error(403, 'Only the store owner can do this.');
	return { store, user };
}

export const load: PageServerLoad = async ({ locals, url }) => {
	const { store } = owner(locals);
	const [sub, plans] = await Promise.all([merchantSubscription(store.id, url), activePlans()]);

	// The same UPI QR as the payment email, drawn here so it needs no other site.
	let pay: { upiId: string; payeeName: string; qrSvg: string } | null = null;
	if (sub.pending) {
		const upi = await upiConfig();
		if (upi) {
			const uri = upiPayUri({
				...upi,
				totalPaise: sub.pending.totalPaise,
				reference: sub.pending.paymentReference
			});
			pay = {
				upiId: upi.upiId,
				payeeName: upi.payeeName,
				qrSvg: await QRCode.toString(uri, { type: 'svg', margin: 0, errorCorrectionLevel: 'M' })
			};
		}
	}

	return {
		current: sub.current,
		upcoming: sub.upcoming,
		paidUntil: sub.paidUntil,
		pending: sub.pending && {
			planName: sub.pending.planName,
			months: sub.pending.months,
			pricePaise: sub.pending.pricePaise,
			discountPaise: sub.pending.discountPaise,
			gstRateBp: sub.pending.gstRateBp,
			gstPaise: sub.pending.gstPaise,
			totalPaise: sub.pending.totalPaise,
			reference: sub.pending.paymentReference,
			createdAt: sub.pending.createdAt,
			payUrl: sub.pending.payUrl
		},
		pay,
		invoices: sub.invoices,
		plans,
		// A store still waiting for its first payment pays from the onboarding email.
		firstPayment: store.status === 'awaiting_payment',
		now: Date.now()
	};
};

export const actions: Actions = {
	renew: async ({ locals, request, url }) => {
		const { store, user } = owner(locals);
		const planId = String((await request.formData()).get('plan') ?? '');
		if (!UUID.test(planId)) {
			return fail(400, { tone: 'danger' as const, message: 'Choose a plan to renew with.' });
		}
		try {
			const { delivery } = await requestRenewal({
				store,
				owner: { id: user.id, name: user.name, email: user.email },
				planId,
				current: url
			});
			return {
				tone: delivery === 'failed' ? ('warning' as const) : ('success' as const),
				message:
					delivery === 'failed'
						? 'Renewal requested. Pay with the QR code below; the email copy could not be sent.'
						: `Renewal requested. Pay with the QR code below. We have also emailed it to ${user.email}.`
			};
		} catch (err) {
			if (err instanceof RenewalError) {
				return fail(409, { tone: 'warning' as const, message: err.message });
			}
			throw err;
		}
	},

	cancel: async ({ locals }) => {
		const { store, user } = owner(locals);
		const done = await cancelRenewal(store.id, { type: 'merchant', id: user.id });
		if (!done) {
			return fail(409, {
				tone: 'warning' as const,
				message: 'There is no renewal waiting for payment. It may already have been confirmed.'
			});
		}
		return { tone: 'success' as const, message: 'Renewal request cancelled.' };
	}
};
