import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { findCurrent, isPlanned, merchantNav, platformNav, type NavGroup } from './navigation';

/** Where each console's pages live (hooks.ts adds the host prefix). */
function routeFile(nav: NavGroup[], href: string): string {
	if (nav === platformNav)
		return `src/routes/platform/(app)${href === '/' ? '' : href}/+page.svelte`;
	return `src/routes/store/admin/(app)${href.replace(/^\/admin/, '')}/+page.svelte`;
}

describe.each([
	['Sympho Admin', platformNav],
	['merchant admin', merchantNav]
])('%s navigation', (_name, nav) => {
	const items = nav.flatMap((g) => g.items);

	it('has a page for every item, built or planned', () => {
		for (const item of items) {
			expect(existsSync(routeFile(nav, item.href)), `${item.href} has no +page.svelte`).toBe(true);
		}
	});

	it('uses each href once', () => {
		const hrefs = items.map((i) => i.href);
		expect(new Set(hrefs).size).toBe(hrefs.length);
	});
});

describe('Sympho Admin structure', () => {
	it('has the Phase 0 sections built', () => {
		const built = platformNav.flatMap((g) => g.items).filter((i) => !isPlanned(i));
		expect(built.map((i) => i.href)).toEqual([
			'/',
			'/stores',
			'/stores/new',
			'/billing/subscriptions',
			'/billing/plans',
			'/billing/settings',
			'/activity',
			'/account'
		]);
	});

	it('picks the most specific item for the breadcrumb', () => {
		expect(findCurrent(platformNav, '/stores/new')?.item.name).toBe('Onboard merchant');
		expect(findCurrent(platformNav, '/stores/1234')?.item.name).toBe('Stores');
		expect(findCurrent(platformNav, '/billing/plans')?.group.label).toBe('Billing');
		expect(findCurrent(platformNav, '/')?.item.name).toBe('Dashboard');
	});
});
