/**
 * "What needs doing" on Home: one ordered list, most urgent first, each line
 * linking straight to where the work is done.
 */
import type { Link } from '$lib/links';
import { open } from './links';

export type TaskState = {
	supportRequests: number;
	ticketReplies: number;
	/** Null when the person's role does not work on orders. */
	orders: { pack: number; ship: number; transit: number; returns: number } | null;
	/** Null when the person's role does not work on the catalog. */
	outOfStock: number | null;
};

export type Task = {
	rel: string;
	icon: string;
	title: string;
	body: string;
	count: number;
	link: Link;
};

const n = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

export function homeTasks(s: TaskState): Task[] {
	const tasks: Task[] = [];
	const add = (
		count: number,
		rel: string,
		icon: string,
		title: string,
		body: string,
		cta: string,
		href: string
	) => {
		if (count > 0) tasks.push({ rel, icon, title, body, count, link: open(rel, cta, href) });
	};
	const o = s.orders;
	add(
		s.supportRequests,
		'support',
		'admin_panel_settings',
		'SymphoKart support asks to view your store',
		'Nobody can look inside until you approve.',
		'Decide',
		'/admin/settings/support'
	);
	add(
		o?.returns ?? 0,
		'returns',
		'assignment_return',
		n(o?.returns ?? 0, 'open return or exchange', 'open returns and exchanges'),
		'Approve, receive, then refund or send the replacement.',
		'Handle',
		'/admin/returns'
	);
	add(
		o?.ship ?? 0,
		'ship',
		'local_shipping',
		n(o?.ship ?? 0, 'packed order to ship', 'packed orders to ship'),
		'Hand over to a courier and enter the tracking number.',
		'Ship',
		'/admin/orders?stage=ship'
	);
	add(
		o?.pack ?? 0,
		'pack',
		'inventory_2',
		n(o?.pack ?? 0, 'new order to pack', 'new orders to pack'),
		'Paid and waiting. The oldest comes first.',
		'Pack',
		'/admin/orders?stage=pack'
	);
	add(
		s.ticketReplies,
		'tickets',
		'contact_support',
		n(s.ticketReplies, 'reply from SymphoKart', 'replies from SymphoKart'),
		'On a ticket you raised.',
		'Read',
		'/admin/help'
	);
	add(
		s.outOfStock ?? 0,
		'restock',
		'warehouse',
		n(s.outOfStock ?? 0, 'item out of stock', 'items out of stock'),
		'Shoppers cannot buy these until you add stock.',
		'Restock',
		'/admin/inventory?filter=out'
	);
	add(
		o?.transit ?? 0,
		'transit',
		'route',
		n(o?.transit ?? 0, 'order on the way', 'orders on the way'),
		'Mark them delivered when they arrive.',
		'See',
		'/admin/orders?stage=transit'
	);
	// The first line is the one to start with.
	if (tasks[0] && tasks[0].rel !== 'transit') tasks[0].link = { ...tasks[0].link, tone: 'primary' };
	return tasks;
}
