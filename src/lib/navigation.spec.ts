import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
	currentTab,
	findCurrent,
	isActive,
	isPlanned,
	merchantNav,
	platformNav,
	type NavGroup
} from './navigation';

/** Where each console's pages live (hooks.ts adds the host prefix). */
function routeFile(nav: NavGroup[], href: string): string {
	if (nav === platformNav)
		return `src/routes/platform/(app)${href === '/' ? '' : href}/+page.svelte`;
	return `src/routes/store/admin/(app)${href.split('?')[0]!.replace(/^\/admin/, '')}/+page.svelte`;
}

describe.each([
	['Sympho Admin', platformNav],
	['merchant admin', merchantNav]
])('%s navigation', (_name, nav) => {
	const items = nav.flatMap((g) => g.items);

	it('has a page for every item, built or planned', () => {
		for (const item of items) {
			for (const href of [item.href, ...(item.tabs ?? []).map((t) => t.href)])
				expect(existsSync(routeFile(nav, href)), `${href} has no +page.svelte`).toBe(true);
		}
	});

	it('uses each href once', () => {
		const hrefs = items.map((i) => i.href);
		expect(new Set(hrefs).size).toBe(hrefs.length);
	});
});

describe('merchant admin workspaces', () => {
	const item = (path: string) => findCurrent(merchantNav, path)?.item.name;

	it('keeps the sidebar short', () => {
		expect(merchantNav.flatMap((g) => g.items).length).toBeLessThanOrEqual(8);
	});

	it('finds the workspace a page belongs to', () => {
		expect(item('/admin')).toBe('Home');
		expect(item('/admin/orders/123')).toBe('Orders');
		expect(item('/admin/returns')).toBe('Orders');
		expect(item('/admin/customers/a-1')).toBe('Orders');
		expect(item('/admin/inventory')).toBe('Products');
		expect(item('/admin/settings/domain')).toBe('Online store');
		expect(item('/admin/settings/payments')).toBe('Settings');
		expect(item('/admin/settings/support')).toBe('Help');
		expect(item('/admin/setup')).toBeUndefined();
	});

	it('marks one workspace active per page', () => {
		const items = merchantNav.flatMap((g) => g.items);
		for (const href of items.flatMap((i) => [i.href, ...(i.tabs ?? []).map((t) => t.href)]))
			expect(items.filter((i) => isActive(i, href.split('?')[0]!)).length, href).toBe(1);
	});

	it('opens the most specific tab, or the one the page names', () => {
		const tabs = (name: string) =>
			merchantNav.flatMap((g) => g.items).find((i) => i.name === name)!.tabs!;
		expect(currentTab(tabs('Online store'), '/admin/settings/storefront/home')?.name).toBe(
			'Home page'
		);
		expect(currentTab(tabs('Offers'), '/admin/offers/new')?.name).toBe('Offers');
		expect(currentTab(tabs('Orders'), '/admin/orders/1', '/admin/orders?stage=ship')?.name).toBe(
			'To ship'
		);
	});
});

describe('Sympho Admin structure', () => {
	it('has the Phase 0 sections built', () => {
		const built = platformNav.flatMap((g) => g.items).filter((i) => !isPlanned(i));
		expect(built.map((i) => i.href)).toEqual([
			'/',
			'/stores',
			'/billing/plans',
			'/billing/settings',
			'/support/tickets',
			'/insights/analytics',
			'/insights/reports',
			'/account'
		]);
	});

	it('picks the most specific item for the breadcrumb', () => {
		expect(findCurrent(platformNav, '/stores/new')?.item.name).toBe('Stores');
		expect(findCurrent(platformNav, '/stores/1234')?.item.name).toBe('Stores');
		expect(findCurrent(platformNav, '/billing/plans')?.group.label).toBe('Billing');
		expect(findCurrent(platformNav, '/')?.item.name).toBe('Dashboard');
	});
});
