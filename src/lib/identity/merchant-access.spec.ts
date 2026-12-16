import { describe, expect, it } from 'vitest';
import { merchantNav } from '$lib/navigation';
import { areaForRoute, can, canAccess, navFor } from './merchant-access';

const R = '/store/admin/(app)';

describe('areaForRoute', () => {
	it('maps route folders to sections', () => {
		expect(areaForRoute(R)).toBe('home');
		expect(areaForRoute(`${R}/orders/[id]/credit-notes/[refundId]`)).toBe('orders');
		expect(areaForRoute(`${R}/returns/[id]`)).toBe('orders');
		expect(areaForRoute(`${R}/products/new`)).toBe('catalog');
		expect(areaForRoute(`${R}/settings/payments`)).toBe('payments');
		expect(areaForRoute(`${R}/settings/staff`)).toBe('staff');
		expect(areaForRoute(`${R}/settings/domain`)).toBe('domain');
		expect(areaForRoute(`${R}/settings/support`)).toBe('support');
		expect(areaForRoute(`${R}/settings/subscription`)).toBe('subscription');
		expect(areaForRoute(`${R}/help/[id]`)).toBe('help');
		expect(areaForRoute(`${R}/reviews`)).toBe('reviews');
		expect(areaForRoute(`${R}/analytics/export`)).toBe('analytics');
		expect(areaForRoute(`${R}/expenses/export`)).toBe('expenses');
		expect(areaForRoute(`${R}/products/write`)).toBe('catalog');
	});

	it('matches whole segments only', () => {
		expect(areaForRoute(`${R}/ordersx`)).toBeNull();
		expect(areaForRoute(`${R}/settings`)).toBeNull();
	});

	it('ignores routes outside the merchant admin', () => {
		expect(areaForRoute('/store/(storefront)/orders/[id]')).toBeNull();
		expect(areaForRoute('/platform/(app)/stores')).toBeNull();
	});
});

describe('canAccess', () => {
	it('lets the owner open everything, including unmapped routes', () => {
		expect(canAccess('owner', 'staff')).toBe(true);
		expect(canAccess('owner', null)).toBe(true);
	});

	it('keeps staff to their sections', () => {
		expect(canAccess('manager', 'orders')).toBe(true);
		expect(canAccess('manager', 'staff')).toBe(false);
		expect(canAccess('manager', 'domain')).toBe(false);
		expect(canAccess('manager', 'support')).toBe(false);
		// SymphoKart's bill is the owner's alone.
		expect(canAccess('owner', 'subscription')).toBe(true);
		for (const who of ['manager', 'orders', 'catalog', 'support'] as const) {
			expect(canAccess(who, 'subscription')).toBe(false);
		}
		expect(canAccess('catalog', 'help')).toBe(true);
		expect(canAccess('orders', 'orders')).toBe(true);
		expect(canAccess('orders', 'catalog')).toBe(false);
		expect(canAccess('orders', 'business')).toBe(false);
		expect(canAccess('catalog', 'catalog')).toBe(true);
		expect(canAccess('catalog', 'orders')).toBe(false);
		expect(canAccess('manager', 'reviews')).toBe(true);
		expect(canAccess('catalog', 'reviews')).toBe(true);
		expect(canAccess('orders', 'reviews')).toBe(false);
		// What the store spends stays with the owner and managers.
		for (const who of ['orders', 'catalog', 'support'] as const)
			expect(canAccess(who, 'expenses')).toBe(false);
		expect(canAccess('manager', 'expenses')).toBe(true);
		// Revenue: the same people who see sales on Home.
		for (const who of ['owner', 'manager', 'support', 'orders', 'catalog'] as const) {
			expect(canAccess(who, 'analytics')).toBe(can(who, 'sales'));
		}
	});

	it('lets a support viewer read the store but never keys, staff, domain or support settings', () => {
		for (const area of ['home', 'catalog', 'orders', 'business', 'storefront'] as const) {
			expect(canAccess('support', area)).toBe(true);
		}
		for (const area of ['payments', 'staff', 'domain', 'support', 'help', 'preview'] as const) {
			expect(canAccess('support', area)).toBe(false);
		}
		expect(canAccess('support', null)).toBe(false);
		expect(can('support', 'refunds')).toBe(false);
		expect(can('support', 'payments.manage')).toBe(false);
	});

	it('closes unmapped routes to staff', () => {
		expect(canAccess('manager', null)).toBe(false);
	});

	it('gives an account with no role Home only', () => {
		expect(canAccess(null, 'home')).toBe(true);
		expect(canAccess(null, 'orders')).toBe(false);
	});
});

describe('can', () => {
	it('limits money and account actions', () => {
		expect(can('owner', 'refunds')).toBe(true);
		expect(can('manager', 'refunds')).toBe(true);
		expect(can('orders', 'refunds')).toBe(false);
		expect(can('manager', 'payments.manage')).toBe(false);
		expect(can('manager', 'publish')).toBe(false);
		expect(can('manager', 'staff.manage')).toBe(false);
		expect(can(null, 'sales')).toBe(false);
	});
});

describe('navFor', () => {
	const hrefs = (a: Parameters<typeof navFor>[1]) =>
		navFor(merchantNav, a).flatMap((g) => g.items.map((i) => i.href));

	it('shows the owner every section', () => {
		expect(hrefs('owner')).toEqual(merchantNav.flatMap((g) => g.items.map((i) => i.href)));
	});

	it('shows Orders staff only their sections', () => {
		expect(hrefs('orders')).toEqual(['/admin', '/admin/orders', '/admin/help']);
	});

	it('keeps only the tabs a person may open, and opens a workspace on one of them', () => {
		const tabs = (a: Parameters<typeof navFor>[1], name: string) =>
			navFor(merchantNav, a)
				.flatMap((g) => g.items)
				.find((i) => i.name === name)
				?.tabs?.map((t) => t.name);
		expect(tabs('manager', 'Settings')).toEqual(['Business details', 'Payments']);
		expect(tabs('manager', 'Online store')).toEqual(['Look and delivery', 'Home page']);
		expect(tabs('orders', 'Help')).toEqual(['Tickets']);
		expect(tabs('support', 'Help')).toBeUndefined();
		expect(tabs('support', 'Settings')).toEqual(['Business details']);
		expect(tabs('catalog', 'Orders')).toBeUndefined();
		for (const who of ['owner', 'manager', 'orders', 'catalog', 'support'] as const)
			for (const i of navFor(merchantNav, who).flatMap((g) => g.items))
				for (const href of [i.href, ...(i.tabs ?? []).map((t) => t.href)])
					expect(
						canAccess(who, areaForRoute(R + href.split('?')[0]!.replace(/^\/admin/, ''))),
						`${who} ${href}`
					).toBe(true);
	});

	it('every merchant nav item belongs to a section', () => {
		for (const item of merchantNav.flatMap((g) => g.items)) {
			for (const href of [item.href, ...(item.tabs ?? []).map((t) => t.href)])
				expect(areaForRoute(R + href.split('?')[0]!.replace(/^\/admin/, '')), href).not.toBeNull();
		}
	});
});
