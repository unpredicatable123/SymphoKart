/**
 * Plain-language labels for audit log actions. Add a line here whenever new
 * code writes a new action, so the Activity page never shows a raw key.
 */
const LABELS: Record<string, { text: string; icon: string }> = {
	'store.onboarded': { text: 'Onboarded the store', icon: 'add_business' },
	'store.invite_resent': { text: 'Re-sent the owner invite', icon: 'forward_to_inbox' },
	'store.suspended': { text: 'Suspended the store', icon: 'block' },
	'store.reinstated': { text: 'Reinstated the store', icon: 'restart_alt' },
	'platform.signed_in': { text: 'Signed in to Sympho Admin', icon: 'login' },
	'merchant.signed_in': { text: 'Signed in to the store admin', icon: 'login' },
	'merchant.invite_accepted': {
		text: 'Accepted the invite and set a password',
		icon: 'how_to_reg'
	},
	// Merchant admin (Phase 1)
	'store.business_updated': { text: 'Updated business details', icon: 'badge' },
	'store.address_updated': { text: 'Updated the business address', icon: 'location_on' },
	'store.setup_completed': { text: 'Finished store setup', icon: 'task_alt' },
	'catalog.category_created': { text: 'Added a category', icon: 'category' },
	'catalog.category_renamed': { text: 'Renamed a category', icon: 'edit' },
	'catalog.category_deleted': { text: 'Deleted a category', icon: 'delete' },
	'catalog.product_created': { text: 'Added a product', icon: 'add_box' },
	'catalog.product_updated': { text: 'Edited a product', icon: 'edit' },
	'catalog.product_status': { text: 'Changed a product’s status', icon: 'toggle_on' },
	'catalog.product_deleted': { text: 'Deleted a product', icon: 'delete' },
	'catalog.stock_updated': { text: 'Updated stock', icon: 'warehouse' },
	'catalog.images_added': { text: 'Added product photos', icon: 'add_photo_alternate' },
	'catalog.image_deleted': { text: 'Deleted a product photo', icon: 'hide_image' },
	'payment.razorpay_connected': { text: 'Connected Razorpay', icon: 'account_balance' },
	'payment.razorpay_disconnected': { text: 'Disconnected Razorpay', icon: 'link_off' }
};

export function activityLabel(action: string): { text: string; icon: string } {
	return LABELS[action] ?? { text: action, icon: 'radio_button_unchecked' };
}

export const ACTOR_LABEL: Record<string, string> = {
	platform: 'SymphoKart team',
	merchant: 'Merchant',
	customer: 'Customer',
	system: 'System'
};
