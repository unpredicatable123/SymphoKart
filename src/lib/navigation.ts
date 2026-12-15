/**
 * One navigation map per console. It feeds the sidebar and the breadcrumb
 * (and later the ⌘K palette) so they never disagree (design.md §5.1).
 * Only Phase 0 pages are listed; add items as phases land.
 */
export type NavItem = {
	name: string;
	href: string;
	icon: string;
	/** 3–5 word verb phrase */
	hint: string;
	/** Match only the exact path (for the dashboard). */
	exact?: boolean;
};

export type NavGroup = { label: string; items: NavItem[] };

export const platformNav: NavGroup[] = [
	{
		label: 'Overview',
		items: [
			{
				name: 'Dashboard',
				href: '/',
				icon: 'space_dashboard',
				hint: 'See the platform at a glance',
				exact: true
			}
		]
	},
	{
		label: 'Merchants',
		items: [
			{ name: 'Stores', href: '/stores', icon: 'storefront', hint: 'Monitor every store' },
			{
				name: 'Onboard merchant',
				href: '/stores/new',
				icon: 'add_business',
				hint: 'Create a store and invite its owner',
				exact: true
			}
		]
	}
];

export const merchantNav: NavGroup[] = [
	{
		label: 'Store',
		items: [
			{
				name: 'Home',
				href: '/admin',
				icon: 'space_dashboard',
				hint: 'Your store at a glance',
				exact: true
			}
		]
	}
];

export function isActive(item: NavItem, pathname: string): boolean {
	if (item.exact) return pathname === item.href;
	return pathname === item.href || pathname.startsWith(item.href + '/');
}

/** The most specific item that matches, and its group, for the breadcrumb. */
export function findCurrent(nav: NavGroup[], pathname: string) {
	let best: { group: NavGroup; item: NavItem } | null = null;
	for (const group of nav) {
		for (const item of group.items) {
			if (isActive(item, pathname) && (!best || item.href.length > best.item.href.length)) {
				best = { group, item };
			}
		}
	}
	return best;
}
