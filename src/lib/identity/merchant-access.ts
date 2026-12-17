/**
 * Who can do what in the merchant admin. Pure and browser-safe: the server
 * hook enforces it on every page and form action, and the UI uses the same
 * rules to hide what a person cannot open.
 *
 * Fixed roles, so an owner can explain them in one sentence each:
 * - owner:   everything (the account the SymphoKart team onboarded), including
 *            SymphoKart's own subscription and its invoices
 * - manager: runs the store day to day; not payment keys, staff, domain or publishing
 * - orders:  packs, ships and handles returns; no refunds
 * - catalog: products, categories, stock and reviews
 *
 * 'support' is not a staff role: it is a SymphoKart team member viewing the
 * store read-only after the owner approved support access (core rule 5).
 * Never payment keys, staff or the domain.
 */
import type { NavGroup, NavItem } from '$lib/navigation';

export const STAFF_ROLES = ['manager', 'orders', 'catalog'] as const;
export type StaffRole = (typeof STAFF_ROLES)[number];
export type MerchantAccess = 'owner' | StaffRole | 'support';

export const ROLE_INFO: Record<MerchantAccess, { label: string; summary: string }> = {
	owner: { label: 'Owner', summary: 'Everything, including payments, staff and publishing' },
	manager: {
		label: 'Manager',
		summary:
			'Orders, refunds, catalog, customers and store settings. Not payments, staff, domain or publishing'
	},
	orders: {
		label: 'Orders',
		summary: 'Orders, shipping, returns and customers. No refunds'
	},
	catalog: { label: 'Catalog', summary: 'Products, categories, inventory and reviews' },
	support: {
		label: 'SymphoKart support',
		summary: 'Read-only, while the owner allows it. Not payments, staff or domain'
	}
};

export const isStaffRole = (v: unknown): v is StaffRole =>
	typeof v === 'string' && (STAFF_ROLES as readonly string[]).includes(v);

/** Sections of the merchant admin, one per route folder. */
export type Area =
	| 'home'
	| 'analytics'
	| 'expenses'
	| 'setup'
	| 'catalog'
	| 'reviews'
	| 'orders'
	| 'offers'
	| 'business'
	| 'payments'
	| 'storefront'
	| 'staff'
	| 'domain'
	| 'subscription'
	| 'support'
	| 'help'
	| 'preview';

export const AREA_LABEL: Record<Area, string> = {
	home: 'Home',
	analytics: 'Sales figures',
	expenses: 'Expenses',
	setup: 'Setup',
	catalog: 'Catalog',
	reviews: 'Reviews',
	orders: 'Orders',
	offers: 'Offers',
	business: 'Business details',
	payments: 'Payments',
	storefront: 'Storefront settings',
	staff: 'Staff',
	domain: 'Domain',
	subscription: 'Subscription',
	support: 'Support access',
	help: 'Help',
	preview: 'Preview'
};

const AREAS: Record<MerchantAccess, ReadonlySet<Area>> = {
	owner: new Set<Area>([
		'home',
		'analytics',
		'expenses',
		'setup',
		'catalog',
		'reviews',
		'orders',
		'offers',
		'business',
		'payments',
		'storefront',
		'staff',
		'domain',
		'subscription',
		'support',
		'help',
		'preview'
	]),
	manager: new Set<Area>([
		'home',
		'analytics',
		'expenses',
		'setup',
		'catalog',
		'reviews',
		'orders',
		'offers',
		'business',
		'payments',
		'storefront',
		'help',
		'preview'
	]),
	orders: new Set<Area>(['home', 'orders', 'help', 'preview']),
	catalog: new Set<Area>(['home', 'catalog', 'reviews', 'help', 'preview']),
	support: new Set<Area>([
		'home',
		'analytics',
		'setup',
		'catalog',
		'orders',
		'reviews',
		'offers',
		'business',
		'storefront'
	])
};

/** Actions inside a section that need more than access to it. */
export type Capability =
	| 'refunds' // refund or cancel a paid order, refund a return
	| 'sales' // revenue figures on Home
	| 'payments.manage' // connect or change Razorpay keys
	| 'publish' // publish or take the store offline
	| 'staff.manage';

const CAPABILITIES: Record<MerchantAccess, ReadonlySet<Capability>> = {
	owner: new Set<Capability>(['refunds', 'sales', 'payments.manage', 'publish', 'staff.manage']),
	manager: new Set<Capability>(['refunds', 'sales']),
	orders: new Set<Capability>(),
	catalog: new Set<Capability>(),
	support: new Set<Capability>(['sales'])
};

/** A staff account with no role row gets Home only: missing data never widens access. */
export function canAccess(access: MerchantAccess | null, area: Area | null): boolean {
	if (area === 'home') return true;
	if (!access || !area) return access === 'owner';
	return AREAS[access].has(area);
}

export function can(access: MerchantAccess | null, capability: Capability): boolean {
	return !!access && CAPABILITIES[access].has(capability);
}

const MERCHANT_APP = '/store/admin/(app)';

/** Route folder → section. Prefix match on whole segments. */
const ROUTE_AREAS: [string, Area][] = [
	['/analytics', 'analytics'],
	['/expenses', 'expenses'],
	['/setup', 'setup'],
	['/products', 'catalog'],
	['/categories', 'catalog'],
	['/inventory', 'catalog'],
	['/reviews', 'reviews'],
	['/orders', 'orders'],
	['/customers', 'orders'],
	['/shipping', 'orders'],
	['/returns', 'orders'],
	['/offers', 'offers'],
	['/settings/business', 'business'],
	['/settings/payments', 'payments'],
	['/settings/storefront', 'storefront'],
	['/settings/staff', 'staff'],
	['/settings/domain', 'domain'],
	['/settings/subscription', 'subscription'],
	['/settings/support', 'support'],
	['/help', 'help'],
	['/preview', 'preview']
];

/**
 * The section a merchant admin route belongs to, from SvelteKit's route id.
 * A route not listed here returns null, which only the owner may open, so a
 * new page is closed to staff until it is given a section.
 */
export function areaForRoute(routeId: string): Area | null {
	if (!routeId.startsWith(MERCHANT_APP)) return null;
	const rest = routeId.slice(MERCHANT_APP.length);
	if (rest === '') return 'home';
	for (const [prefix, area] of ROUTE_AREAS) {
		if (rest === prefix || rest.startsWith(prefix + '/')) return area;
	}
	return null;
}

/** The admin path for a nav href (/admin/orders → route id), for filtering the menu. */
function areaForHref(href: string): Area | null {
	const path = href.split('?')[0]!.replace(/^\/admin/, '');
	return areaForRoute(MERCHANT_APP + path);
}

/**
 * The menu with only the pages this person can open. A workspace keeps the
 * tabs they may use and opens on the first of them; empty ones are dropped.
 */
export function navFor(nav: NavGroup[], access: MerchantAccess | null): NavGroup[] {
	const allowed = (href: string) => canAccess(access, areaForHref(href));
	const itemFor = (i: NavItem): NavItem[] => {
		if (!i.tabs) return allowed(i.href) ? [i] : [];
		const tabs = i.tabs.filter((t) => allowed(t.href));
		if (!tabs.length) return [];
		return [{ ...i, tabs, href: allowed(i.href) ? i.href : tabs[0]!.href }];
	};
	return nav
		.map((g) => ({ ...g, items: g.items.flatMap(itemFor) }))
		.filter((g) => g.items.length > 0);
}

export function isArea(v: unknown): v is Area {
	return typeof v === 'string' && v in AREA_LABEL;
}
