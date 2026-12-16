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
				hint: 'Export platform reports',
				phase: 4
			}
		]
	},
	{
		label: 'Platform',
		items: [
			{
				name: 'Activity',
				href: '/activity',
				icon: 'history',
				hint: 'Who did what, when',
				phase: 0
			},
			{
				name: 'Your account',
				href: '/account',
				icon: 'manage_accounts',
				hint: 'Password, two-step and sessions',
				phase: 0
			},
			{
				name: 'Team',
				href: '/team',
				icon: 'group',
				hint: 'Manage platform staff and roles',
				phase: 4
			},
			{
				name: 'Settings',
				href: '/settings',
				icon: 'settings',
				hint: 'Reserved names and defaults',
				phase: 4
			}
		]
	}
];

// ---------------------------------------------------------------------------
// Merchant admin ({store}.symphokart.com/admin): built out from Phase 1
// Routes live in src/routes/store/admin/(app)/<href minus /admin>
// ---------------------------------------------------------------------------

export const merchantNav: NavGroup[] = [
	{
		label: 'Store',
		items: [
			{
				name: 'Home',
				href: '/admin',
				icon: 'space_dashboard',
				hint: 'Your store at a glance',
				phase: 0,
				exact: true
			},
			{
				name: 'Analytics',
				href: '/admin/analytics',
				icon: 'monitoring',
				hint: 'See what sells and why',
				phase: 6,
				ready: true
			}
		]
	},
	{
		label: 'Catalog',
		items: [
			{
				name: 'Products',
				href: '/admin/products',
				icon: 'inventory_2',
				hint: 'Add and edit what you sell',
				phase: 1
			},
			{
				name: 'Categories',
				href: '/admin/categories',
				icon: 'category',
				hint: 'Group products for shoppers',
				phase: 1
			},
			{
				name: 'Inventory',
				href: '/admin/inventory',
				icon: 'warehouse',
				hint: 'Keep stock counts right',
				phase: 1
			},
			{
				name: 'Reviews',
				href: '/admin/reviews',
				icon: 'reviews',
				hint: 'Read and moderate reviews',
				phase: 5,
				ready: true
			}
		]
	},
	{
		label: 'Sales',
		items: [
			{
				name: 'Orders',
				href: '/admin/orders',
				icon: 'receipt_long',
				hint: 'See and pack new orders',
				phase: 2
			},
			{
				name: 'Customers',
				href: '/admin/customers',
				icon: 'group',
				hint: 'Know who buys from you',
				phase: 3
			},
			{
				name: 'Offers',
				href: '/admin/offers',
				icon: 'sell',
				hint: 'Run discounts and coupons',
				phase: 5,
				ready: true
			}
		]
	},
	{
		label: 'Fulfilment',
		items: [
			{
				name: 'Shipping',
				href: '/admin/shipping',
				icon: 'local_shipping',
				hint: 'Ship orders with couriers',
				phase: 3
			},
			{
				name: 'Returns',
				href: '/admin/returns',
				icon: 'assignment_return',
				hint: 'Handle returns and exchanges',
				phase: 3
			}
		]
	},
	{
		label: 'Settings',
		items: [
			{
				name: 'Business details',
				href: '/admin/settings/business',
				icon: 'badge',
				hint: 'Legal name, GSTIN and address',
				phase: 1
			},
			{
				name: 'Payments',
				href: '/admin/settings/payments',
				icon: 'account_balance',
				hint: 'Connect your Razorpay account',
				phase: 1
			},
			{
				name: 'Storefront',
				href: '/admin/settings/storefront',
				icon: 'palette',
				hint: 'Theme, logo and publishing',
				phase: 2
			},
			{
				name: 'Staff',
				href: '/admin/settings/staff',
				icon: 'manage_accounts',
				hint: 'Invite staff and set roles',
				phase: 4,
				ready: true
			},
			{
				name: 'Domain',
				href: '/admin/settings/domain',
				icon: 'language',
				hint: 'Use your own web address',
				phase: 4,
				ready: true
			},
			{
				name: 'Subscription',
				href: '/admin/settings/subscription',
				icon: 'workspace_premium',
				hint: 'Your SymphoKart plan, renewal and invoices',
				phase: 4,
				ready: true
			}
		]
	},
	{
		label: 'Help',
		items: [
			{
				name: 'Help',
				href: '/admin/help',
				icon: 'contact_support',
				hint: 'Ask SymphoKart for help',
				phase: 4,
				ready: true
			},
			{
				name: 'Support access',
				href: '/admin/settings/support',
				icon: 'admin_panel_settings',
				hint: 'Approve SymphoKart looking inside',
				phase: 4,
				ready: true
			}
		]
	}
];

// ---------------------------------------------------------------------------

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

/** Look up an item by its exact href (used by planned pages). */
export function findItem(nav: NavGroup[], href: string) {
	for (const group of nav) {
		const item = group.items.find((i) => i.href === href);
		if (item) return { group, item };
	}
	return null;
}
