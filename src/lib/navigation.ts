/**
 * One navigation map per console. It feeds the sidebar, the breadcrumb and
 * the "planned" pages (and later the ⌘K palette) so they never disagree
 * (design.md §5.1).
 *
 * Every section of a console is listed from day one, tagged with the phase
 * that builds it (README phase plan). Sections not built yet show a planned
 * page that says what they will do, so the whole structure is visible and
 * each phase fills in its own folders.
 */
export type Phase = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export type NavItem = {
	name: string;
	href: string;
	/** Material Symbols name */
	icon: string;
	/** 3–5 word verb phrase */
	hint: string;
	/** The phase that builds this section. */
	phase: Phase;
	/** Match only the exact path (for dashboards and "new" pages). */
	exact?: boolean;
	/** Built ahead of CURRENT_PHASE, so not shown as planned. */
	ready?: boolean;
	/** The pages of this workspace, shown as tabs above the page (merchant admin). */
	tabs?: NavTab[];
	/** Which work waiting adds up to the number beside the item. */
	counts?: WorkKey[];
	/** Filled in by the server (src/lib/server/flow/workspace.ts). */
	count?: number;
};

/** Work a merchant can have waiting. */
export type WorkKey = 'pack' | 'ship' | 'transit' | 'returns' | 'outOfStock';

export type NavTab = {
	name: string;
	/** May carry a query, such as ?stage=ship; the page then says which tab is open. */
	href: string;
	counts?: WorkKey;
	count?: number;
};

export type NavGroup = { label: string; items: NavItem[] };

/** The phase being built now. Sections from later phases show as planned. */
export const CURRENT_PHASE: Phase = 3;

export const isPlanned = (item: NavItem) => item.phase > CURRENT_PHASE && !item.ready;

// ---------------------------------------------------------------------------
// Sympho Admin (admin.symphokart.com): the SymphoKart platform team
// Routes live in src/routes/platform/(app)/<href>
// ---------------------------------------------------------------------------

export const platformNav: NavGroup[] = [
	{
		label: 'Overview',
		items: [
			{
				name: 'Dashboard',
				href: '/',
				icon: 'space_dashboard',
				hint: 'See the platform at a glance',
				phase: 0,
				exact: true
			}
		]
	},
	{
		label: 'Merchants',
		items: [
			{
				name: 'Stores',
				href: '/stores',
				icon: 'storefront',
				hint: 'Monitor every store',
				phase: 0
			}
		]
	},
	{
		label: 'Billing',
		items: [
			{
				name: 'Plans',
				href: '/billing/plans',
				icon: 'sell',
				hint: 'Set plan lengths and prices',
				phase: 0
			},
			{
				name: 'Billing settings',
				href: '/billing/settings',
				icon: 'tune',
				hint: 'GSTIN, address and UPI ID',
				phase: 0
			}
		]
	},
	{
		label: 'Support',
		items: [
			{
				name: 'Tickets',
				href: '/support/tickets',
				icon: 'support_agent',
				hint: 'Help merchants with problems',
				phase: 4,
				ready: true
			}
		]
	},
	{
		label: 'Insights',
		items: [
			{
				name: 'Analytics',
				href: '/insights/analytics',
				icon: 'monitoring',
				hint: 'Revenue and renewals',
				phase: 4,
				ready: true
			},
			{
				name: 'Reports',
				href: '/insights/reports',
				icon: 'lab_profile',
				hint: 'Download GST, payment, store and renewal reports',
				phase: 4,
				ready: true
			}
		]
	},
	{
		label: 'Platform',
		items: [
			{
				name: 'Your account',
				href: '/account',
				icon: 'manage_accounts',
				hint: 'Password, two-step and sessions',
				phase: 0
			}
		]
	}
];

// ---------------------------------------------------------------------------
// Merchant admin ({store}.symphokart.com/admin): built out from Phase 1
// Routes live in src/routes/store/admin/(app)/<href minus /admin>
//
// One item per job, not per page: everything needed to finish a job is a tab
// of its workspace, in the order the work happens.
// ---------------------------------------------------------------------------

export const merchantNav: NavGroup[] = [
	{
		label: 'Every day',
		items: [
			{
				name: 'Home',
				href: '/admin',
				icon: 'space_dashboard',
				hint: 'See what needs doing',
				phase: 0,
				exact: true
			},
			{
				name: 'Orders',
				href: '/admin/orders',
				icon: 'receipt_long',
				hint: 'Pack, ship and handle returns',
				phase: 2,
				counts: ['pack', 'ship', 'returns'],
				tabs: [
					{ name: 'To pack', href: '/admin/orders?stage=pack', counts: 'pack' },
					{ name: 'To ship', href: '/admin/orders?stage=ship', counts: 'ship' },
					{ name: 'On the way', href: '/admin/orders?stage=transit', counts: 'transit' },
					{ name: 'Returns', href: '/admin/returns', counts: 'returns' },
					{ name: 'All orders', href: '/admin/orders?stage=all' },
					{ name: 'Customers', href: '/admin/customers' }
				]
			},
			{
				name: 'Products',
				href: '/admin/products',
				icon: 'inventory_2',
				hint: 'What you sell and its stock',
				phase: 1,
				tabs: [
					{ name: 'All products', href: '/admin/products' },
					{ name: 'Stock', href: '/admin/inventory', counts: 'outOfStock' },
					{ name: 'Categories', href: '/admin/categories' },
					{ name: 'Reviews', href: '/admin/reviews' }
				]
			}
		]
	},
	{
		label: 'Grow',
		items: [
			{
				name: 'Offers',
				href: '/admin/offers',
				icon: 'sell',
				hint: 'Run discounts and coupons',
				phase: 5,
				ready: true,
				tabs: [
					{ name: 'Offers', href: '/admin/offers' },
					{ name: 'Refer a friend', href: '/admin/offers/referral' }
				]
			},
			{
				name: 'Money',
				href: '/admin/analytics',
				icon: 'monitoring',
				hint: 'What comes in and what goes out',
				phase: 6,
				ready: true,
				tabs: [
					{ name: 'Sales', href: '/admin/analytics' },
					{ name: 'Expenses', href: '/admin/expenses' }
				]
			}
		]
	},
	{
		label: 'Your store',
		items: [
			{
				name: 'Online store',
				href: '/admin/settings/storefront',
				icon: 'storefront',
				hint: 'Look, home page and publishing',
				phase: 2,
				tabs: [
					{ name: 'Look and delivery', href: '/admin/settings/storefront' },
					{ name: 'Home page', href: '/admin/settings/storefront/home' },
					{ name: 'Domain', href: '/admin/settings/domain' }
				]
			},
			{
				name: 'Settings',
				href: '/admin/settings/business',
				icon: 'settings',
				hint: 'Business, payments, staff and plan',
				phase: 1,
				tabs: [
					{ name: 'Business details', href: '/admin/settings/business' },
					{ name: 'Payments', href: '/admin/settings/payments' },
					{ name: 'Staff', href: '/admin/settings/staff' },
					{ name: 'Subscription', href: '/admin/settings/subscription' }
				]
			},
			{
				name: 'Help',
				href: '/admin/help',
				icon: 'contact_support',
				hint: 'Ask SymphoKart for help',
				phase: 4,
				ready: true,
				tabs: [
					{ name: 'Tickets', href: '/admin/help' },
					{ name: 'Support access', href: '/admin/settings/support' }
				]
			}
		]
	}
];

// ---------------------------------------------------------------------------

const pathOf = (href: string) => href.split('?')[0]!;
const covers = (href: string, pathname: string) =>
	pathname === pathOf(href) || pathname.startsWith(pathOf(href) + '/');

/** How exactly an item matches a path: the length of its longest matching page, or -1. */
function matchLength(item: NavItem, pathname: string): number {
	if (item.exact) return pathname === item.href ? item.href.length : -1;
	let best = -1;
	for (const href of [item.href, ...(item.tabs ?? []).map((t) => t.href)]) {
		if (covers(href, pathname)) best = Math.max(best, pathOf(href).length);
	}
	return best;
}

export function isActive(item: NavItem, pathname: string): boolean {
	return matchLength(item, pathname) >= 0;
}

/** The most specific item that matches, and its group, for the breadcrumb. */
export function findCurrent(nav: NavGroup[], pathname: string) {
	let best: { group: NavGroup; item: NavItem } | null = null;
	let length = -1;
	for (const group of nav) {
		for (const item of group.items) {
			const n = matchLength(item, pathname);
			if (n > length) {
				best = { group, item };
				length = n;
			}
		}
	}
	return best;
}

/**
 * The open tab of a workspace. Tabs that share a path (the stages of an order)
 * can only be told apart by the page, which passes `open`.
 */
export function currentTab(tabs: NavTab[], pathname: string, open?: string | null): NavTab | null {
	if (open) return tabs.find((t) => t.href === open) ?? null;
	let best: NavTab | null = null;
	for (const t of tabs) {
		if (covers(t.href, pathname) && (!best || pathOf(t.href).length > pathOf(best.href).length))
			best = t;
	}
	return best;
}

/** Look up an item by its exact href (used by planned pages). */
export function findItem(nav: NavGroup[], href: string) {
	for (const group of nav) {
		const item = group.items.find((i) => i.href === href);
		if (item) return { group, item };
	}
	return null;
}
