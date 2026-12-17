/**
 * The road from a new store to an open one: one list of steps, worked out from
 * what is saved, with the link to the step that comes next. Home, the bar on
 * the setup pages and the redirects after saving all use it, so they can
 * never disagree about what is left.
 */
import type { Link } from '$lib/links';
import { can, canAccess, type MerchantAccess } from '$lib/identity/merchant-access';
import { act, forAccess, open } from './links';

export type SetupState = {
	status: 'awaiting_payment' | 'setup' | 'live' | 'suspended';
	businessStarted: boolean;
	businessDone: boolean;
	products: number;
	activeProducts: number;
	/** The mode Razorpay is connected in, or null when it is not. */
	payments: 'test' | 'live' | null;
};

export type SetupStep = {
	rel: 'business' | 'products' | 'payments' | 'publish';
	icon: string;
	title: string;
	body: string;
	done: boolean;
	link: Link;
};

export type SetupFlow = {
	steps: SetupStep[];
	doneCount: number;
	complete: boolean;
	/** The first step still to do, or null when the store is open. */
	next: SetupStep | null;
};

export function setupFlow(s: SetupState, access: MerchantAccess | null): SetupFlow {
	const live = s.status === 'live';
	const steps: SetupStep[] = [
		{
			rel: 'business',
			icon: 'badge',
			title: 'Business details',
			body: 'Your legal name, GST registration and address, for tax invoices.',
			done: s.businessDone,
			link: s.businessDone
				? open('business', 'Edit', '/admin/settings/business')
				: s.businessStarted
					? open('business', 'Continue', '/admin/setup?step=2')
					: open('business', 'Start', '/admin/setup')
		},
		{
			rel: 'products',
			icon: 'inventory_2',
			title: 'Add products',
			body:
				s.products > 0 && !s.activeProducts
					? 'Make at least one product active so customers can buy it.'
					: 'Prices, stock, HSN/SAC codes and GST rates.',
			done: s.activeProducts > 0,
			link: s.activeProducts
				? open('products', 'View', '/admin/products')
				: s.products
					? open('products', 'Review', '/admin/products?status=draft')
					: open('products', 'Add product', '/admin/products/new')
		},
		{
			rel: 'payments',
			icon: 'account_balance',
			title: 'Connect Razorpay',
			body:
				s.payments === 'test'
					? 'Connected in test mode. Switch to live keys before you open.'
					: 'Customer payments go straight to your own account.',
			done: !!s.payments,
			link: open('payments', s.payments ? 'Manage' : 'Connect', '/admin/settings/payments', {
				blocked:
					s.payments || can(access, 'payments.manage')
						? undefined
						: 'The store owner connects Razorpay.'
			})
		},
		{
			rel: 'publish',
			icon: 'rocket_launch',
			title: 'Choose the look and publish',
			body: live
				? 'Your store is open to customers.'
				: 'Pick a theme, set delivery charges, then open to customers.',
			done: live,
			link: open('publish', live ? 'Manage' : 'Open', '/admin/settings/storefront')
		}
	];
	const reachable = steps.filter((x) => canAccess(access, AREA[x.rel]) || x.done);
	const next = reachable.find((x) => !x.done) ?? null;
	// The next step stands out; the others stay reachable.
	if (next && !next.link.blocked) next.link = { ...next.link, tone: 'primary' };
	const doneCount = steps.filter((x) => x.done).length;
	return { steps, doneCount, complete: doneCount === steps.length, next };
}

const AREA = {
	business: 'business',
	products: 'catalog',
	payments: 'payments',
	publish: 'storefront'
} as const;

/** Opening and closing the store, and looking at it. */
export function storeLinks(
	s: { status: SetupState['status']; ready: boolean },
	access: MerchantAccess | null
): Link[] {
	const links: Link[] = [];
	const at = '/admin/settings/storefront';
	const owner = can(access, 'publish');
	if (s.status === 'setup')
		links.push(
			act('publish', 'Publish store', `${at}?/publish`, {
				tone: 'primary',
				icon: 'rocket_launch',
				blocked: !owner
					? 'Only the store owner can publish.'
					: s.ready
						? undefined
						: 'Finish the steps above, then publish here.'
			})
		);
	if (s.status === 'live' && owner)
		links.push(
			act('unpublish', 'Take store offline', `${at}?/unpublish`, {
				tone: 'destructive',
				icon: 'visibility_off',
				confirm: 'Customers will not be able to order until you publish again.'
			})
		);
	if (canAccess(access, 'preview') || s.status === 'live')
		links.push(
			open(
				'view',
				s.status === 'live' ? 'View store' : 'Preview',
				s.status === 'live' ? '/' : '/admin/preview',
				{ icon: 'open_in_new', external: true, reload: true }
			)
		);
	return forAccess(links, access);
}
