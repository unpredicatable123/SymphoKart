import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { areaForRoute, canAccess, type MerchantAccess } from '$lib/identity/merchant-access';
import { findLink, nextStep, type Link } from '$lib/links';
import { offerLinks, productLinks, reviewLinks } from './catalog';
import { expenseLinks, newExpenseLinks, stockLinks } from './expenses';
import { orderLinks, returnLinks, type OrderState, type ReturnState } from './order';
import { setupFlow, storeLinks, type SetupState } from './setup';
import { homeTasks } from './tasks';

const ROLES: MerchantAccess[] = ['owner', 'manager', 'orders', 'catalog', 'support'];
const rels = (links: Link[]) => links.filter((l) => !l.blocked).map((l) => l.rel);

const order = (over: Partial<OrderState> = {}): OrderState => ({
	id: 'o1',
	number: 1001,
	status: 'paid',
	fulfilment: 'unfulfilled',
	refundable: true,
	cancelling: false,
	totalPaise: 50000,
	refundedPaise: 0,
	shippingPaise: 4900,
	invoiceNumber: 'INV/26-27/00001',
	customerUserId: null,
	paidAt: new Date('2026-12-01'),
	...over
});

describe('orderLinks', () => {
	it('leads from packing to shipping to delivery', () => {
		const step = (fulfilment: OrderState['fulfilment']) =>
			nextStep(orderLinks(order({ fulfilment }), 'owner'))?.rel;
		expect(step('unfulfilled')).toBe('pack');
		expect(step('packed')).toBe('ship');
		expect(step('shipped')).toBe('deliver');
		expect(step('delivered')).toBeUndefined();
	});

	it('offers cancelling only before shipping, refunding for as long as money is left', () => {
		expect(rels(orderLinks(order(), 'owner'))).toContain('cancel-refund');
		expect(rels(orderLinks(order({ fulfilment: 'shipped' }), 'owner'))).not.toContain(
			'cancel-refund'
		);
		expect(rels(orderLinks(order({ fulfilment: 'delivered' }), 'owner'))).toContain('refund');
		expect(
			rels(orderLinks(order({ fulfilment: 'delivered', refundedPaise: 50000 }), 'owner'))
		).not.toContain('refund');
	});

	it('never ships an unpaid, cancelled or half-cancelled order', () => {
		for (const o of [
			order({ status: 'pending', paidAt: null, refundable: false }),
			order({ status: 'cancelled' }),
			order({ cancelling: true, refundedPaise: 50000 })
		])
			expect(rels(orderLinks(o, 'owner'))).not.toEqual(
				expect.arrayContaining([expect.stringMatching(/^(pack|ship|deliver)$/)])
			);
		expect(
			rels(orderLinks(order({ status: 'pending', paidAt: null, refundable: false }), 'orders'))
		).toContain('cancel');
	});

	it('tells orders staff who refunds instead of offering it', () => {
		const links = orderLinks(order(), 'orders');
		expect(rels(links)).toContain('pack');
		expect(rels(links)).not.toContain('refund');
		expect(rels(links)).not.toContain('cancel-refund');
		expect(links.find((l) => l.rel === 'refund')?.blocked).toMatch(/owner or a manager/);
	});
});

describe('courier cost', () => {
	const link = (o: Partial<OrderState>) =>
		findLink(orderLinks(order(o), 'orders'), 'delivery-cost');
	it('is asked for when shipping, saying who pays for delivery', () => {
		const cost = (shippingPaise: number) =>
			findLink(orderLinks(order({ shippingPaise }), 'orders'), 'ship')!.fields!.find(
				(f) => f.name === 'cost'
			)!;
		expect(cost(4900).hint).toMatch(/customer paid ₹49/);
		expect(cost(0).hint).toMatch(/your store pays/);
		expect(cost(0).required).toBeFalsy();
	});
	it('can be entered or corrected once shipped, where the page knows it', () => {
		expect(link({ fulfilment: 'packed', courierCostPaise: null })).toBeUndefined();
		expect(link({ fulfilment: 'shipped' })).toBeUndefined();
		expect(link({ fulfilment: 'shipped', courierCostPaise: null })?.label).toMatch(/Enter/);
		expect(link({ fulfilment: 'delivered', courierCostPaise: 8000 })?.fields?.[0]?.value).toBe(
			'80'
		);
	});
});

describe('stock and expenses', () => {
	const e = {
		id: 'e1',
		category: 'shipping' as const,
		amountPaise: 8000,
		spentOn: '2026-12-01',
		note: '',
		orderId: null,
		orderNumber: null,
		itemLabel: null
	};
	it('adds stock only where stock is counted', () => {
		expect(stockLinks({ id: 'v1', trackInventory: false }, '2026-12-16', 'catalog')).toEqual([]);
		expect(stockLinks({ id: 'v1', trackInventory: true }, '2026-12-16', 'catalog')).toHaveLength(1);
	});
	it('keeps what an order or stock purchase was for', () => {
		const names = (x: object) =>
			findLink(expenseLinks({ ...e, ...x }, '2026-12-16', 'owner'), 'edit')!.fields!.map(
				(f) => f.name
			);
		expect(names({})).toContain('category');
		expect(names({ orderId: 'o1', orderNumber: 1001 })).not.toContain('category');
		expect(names({ itemLabel: 'Tea' })).not.toContain('category');
	});
});

describe('returnLinks', () => {
	const ret = (over: Partial<ReturnState> = {}): ReturnState => ({
		id: 'r1',
		number: 1001,
		orderId: 'o1',
		kind: 'return',
		status: 'requested',
		...over
	});
	const money = { suggestedPaise: 20000, leftPaise: 50000 };

	it('leads from approving to receiving to refunding', () => {
		const step = (r: Partial<ReturnState>) => nextStep(returnLinks(ret(r), 'owner', money))?.rel;
		expect(step({})).toBe('approve');
		expect(step({ status: 'approved' })).toBe('received');
		expect(step({ status: 'received' })).toBe('refund');
		expect(step({ status: 'received', kind: 'exchange' })).toBe('replacement');
		expect(returnLinks(ret({ status: 'completed' }), 'owner', money)).toEqual([]);
		expect(returnLinks(ret({ status: 'rejected' }), 'owner', money)).toEqual([]);
	});

	it('names the return in every action', () => {
		for (const status of ['requested', 'approved', 'received'] as const)
			for (const l of returnLinks(ret({ status }), 'owner', money))
				expect(l.data?.returnId, l.rel).toBe('r1');
	});

	it('links to the order when the list does not know the amount, and keeps refunds from staff', () => {
		expect(findLink(returnLinks(ret({ status: 'received' }), 'owner'), 'refund')).toMatchObject({
			method: 'GET',
			href: '/admin/orders/o1#return-r1'
		});
		expect(
			findLink(returnLinks(ret({ status: 'received' }), 'orders', money), 'refund')
		).toBeUndefined();
	});
});

describe('setupFlow', () => {
	const fresh: SetupState = {
		status: 'setup',
		businessStarted: false,
		businessDone: false,
		products: 0,
		activeProducts: 0,
		payments: null
	};
	it('points at the first step still to do', () => {
		const next = (s: Partial<SetupState>) => setupFlow({ ...fresh, ...s }, 'owner').next?.link.href;
		expect(next({})).toBe('/admin/setup');
		expect(next({ businessStarted: true })).toBe('/admin/setup?step=2');
		const b = { businessStarted: true, businessDone: true };
		expect(next(b)).toBe('/admin/products/new');
		expect(next({ ...b, products: 2 })).toBe('/admin/products?status=draft');
		expect(next({ ...b, products: 2, activeProducts: 1 })).toBe('/admin/settings/payments');
		expect(next({ ...b, products: 2, activeProducts: 1, payments: 'test' })).toBe(
			'/admin/settings/storefront'
		);
	});
	it('is complete once the store is open', () => {
		const f = setupFlow(
			{
				status: 'live',
				businessStarted: true,
				businessDone: true,
				products: 1,
				activeProducts: 1,
				payments: 'live'
			},
			'owner'
		);
		expect(f.complete).toBe(true);
		expect(f.next).toBeNull();
	});
	it('tells a manager what only the owner does', () => {
		const f = setupFlow(
			{ ...fresh, businessStarted: true, businessDone: true, products: 1, activeProducts: 1 },
			'manager'
		);
		expect(f.next?.link.blocked).toMatch(/owner/);
		expect(storeLinks({ status: 'setup', ready: true }, 'manager')[0]?.blocked).toMatch(/owner/);
	});
});

describe('storeLinks', () => {
	it('opens a ready store, closes a live one and leaves a suspended one alone', () => {
		expect(rels(storeLinks({ status: 'setup', ready: true }, 'owner'))).toContain('publish');
		expect(rels(storeLinks({ status: 'setup', ready: false }, 'owner'))).not.toContain('publish');
		expect(rels(storeLinks({ status: 'live', ready: true }, 'owner'))).toContain('unpublish');
		for (const who of ROLES)
			expect(rels(storeLinks({ status: 'suspended', ready: true }, who))).not.toEqual(
				expect.arrayContaining([expect.stringContaining('publish')])
			);
	});
});

describe('homeTasks', () => {
	it('puts waiting work first and leaves out what is empty', () => {
		const t = homeTasks({
			supportRequests: 0,
			ticketReplies: 0,
			orders: { pack: 2, ship: 1, transit: 3, returns: 0 },
			outOfStock: 1
		});
		expect(t.map((x) => x.rel)).toEqual(['ship', 'pack', 'restock', 'transit']);
		expect(t.filter((x) => x.link.tone === 'primary').map((x) => x.rel)).toEqual(['ship']);
		expect(t[1]!.title).toBe('2 new orders to pack');
		expect(
			homeTasks({ supportRequests: 0, ticketReplies: 0, orders: null, outOfStock: null })
		).toEqual([]);
	});
});

describe('every link', () => {
	const all = (who: MerchantAccess): Link[] => {
		const money = { suggestedPaise: 100, leftPaise: 100 };
		const links: Link[] = [];
		for (const status of ['pending', 'paid', 'cancelled'] as const)
			for (const fulfilment of ['unfulfilled', 'packed', 'shipped', 'delivered'] as const)
				links.push(...orderLinks(order({ status, fulfilment, courierCostPaise: null }), who));
		for (const kind of ['return', 'exchange'] as const)
			for (const status of ['requested', 'approved', 'received'] as const) {
				const r = { id: 'r1', number: 1, orderId: 'o1', kind, status };
				links.push(...returnLinks(r, who, money), ...returnLinks(r, who));
			}
		for (const status of ['active', 'draft', 'archived'] as const)
			links.push(...productLinks({ id: 'p1', name: 'Tea', slug: 'tea', status }, true, who));
		for (const on of [true, false])
			links.push(
				...offerLinks({ id: 'f1', active: on }, who),
				...reviewLinks({ id: 'v1', hidden: on, reply: null }, who)
			);
		for (const status of ['setup', 'live', 'suspended'] as const)
			links.push(...storeLinks({ status, ready: true }, who));
		links.push(
			...newExpenseLinks('2026-12-16', who),
			...stockLinks({ id: 'v1', trackInventory: true }, '2026-12-16', who)
		);
		for (const orderId of ['o1', null])
			links.push(
				...expenseLinks(
					{
						id: 'e1',
						category: 'shipping',
						amountPaise: 8000,
						spentOn: '2026-12-01',
						note: '',
						orderId,
						orderNumber: orderId ? 1001 : null,
						itemLabel: null
					},
					'2026-12-16',
					who
				)
			);
		return links;
	};

	const FOLDER: Record<string, string> = {
		'/admin/orders/o1': 'orders/[id]',
		'/admin/products/p1': 'products/[id]'
	};

	it('posts to a form action that exists', () => {
		for (const l of all('owner').filter((x) => x.method === 'POST')) {
			const [path, action] = l.href.split('?/');
			const folder = FOLDER[path!] ?? path!.replace('/admin/', '');
			const file = `src/routes/store/admin/(app)/${folder}/+page.server.ts`;
			expect(existsSync(file), l.href).toBe(true);
			expect(readFileSync(file, 'utf8'), l.href).toMatch(new RegExp(`\\n\\t${action}: async`));
		}
	});

	it('gives read-only support nothing that changes the store', () => {
		expect(all('support').filter((l) => l.method === 'POST')).toEqual([]);
	});

	it('never offers refunds or publishing to a role without them', () => {
		for (const who of ['orders', 'catalog'] as const) {
			const offered = all(who).filter((l) => !l.blocked);
			expect(offered.filter((l) => /refund|publish/i.test(l.href))).toEqual([]);
		}
		expect(all('manager').filter((l) => !l.blocked && /\?\/(un)?publish/.test(l.href))).toEqual([]);
	});

	it('opens only pages the role may open', () => {
		for (const who of ['owner', 'manager'] as const)
			for (const l of all(who).filter((x) => x.href.startsWith('/admin/'))) {
				const route = '/store/admin/(app)' + l.href.split(/[?#]/)[0]!.replace('/admin', '');
				expect(canAccess(who, areaForRoute(route)), `${who} ${l.href}`).toBe(true);
			}
	});
});
