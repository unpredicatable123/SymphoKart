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
	'payment.razorpay_disconnected': { text: 'Disconnected Razorpay', icon: 'link_off' },
	'payment.webhook_secret_saved': { text: 'Saved the Razorpay webhook secret', icon: 'webhook' },
	'payment.webhook_secret_cleared': {
		text: 'Removed the Razorpay webhook secret',
		icon: 'webhook'
	},
	'store.published': { text: 'Published the store', icon: 'rocket_launch' },
	'store.unpublished': { text: 'Took the store offline', icon: 'visibility_off' },
	'store.storefront_updated': { text: 'Changed storefront settings', icon: 'palette' },
	'store.home_updated': { text: 'Changed the home page', icon: 'home' },
	// Reviews (Phase 5): merchant moderation only; shoppers' reviews are not logged here.
	'review.hidden': { text: 'Hid a product review', icon: 'visibility_off' },
	'review.shown': { text: 'Showed a hidden review again', icon: 'visibility' },
	'review.replied': { text: 'Replied to a review', icon: 'reply' },
	'review.reply_removed': { text: 'Removed a reply to a review', icon: 'speaker_notes_off' },
	// Offers (Phase 5)
	'offer.created': { text: 'Created an offer', icon: 'sell' },
	'offer.updated': { text: 'Changed an offer', icon: 'sell' },
	'offer.enabled': { text: 'Switched an offer on', icon: 'toggle_on' },
	'offer.disabled': { text: 'Switched an offer off', icon: 'toggle_off' },
	'offer.deleted': { text: 'Deleted an offer', icon: 'delete' },
	'order.paid': { text: 'Order paid', icon: 'receipt_long' },
	'order.cancelled': { text: 'Cancelled an unpaid order', icon: 'block' },
	'order.packed': { text: 'Packed an order', icon: 'inventory_2' },
	'order.shipped': { text: 'Shipped an order', icon: 'local_shipping' },
	'order.tracking_updated': { text: 'Changed tracking details', icon: 'edit_location' },
	'order.delivered': { text: 'Marked an order delivered', icon: 'where_to_vote' },
	'order.refunded': { text: 'Refunded an order', icon: 'currency_rupee' },
	'order.cancelled_refunded': { text: 'Cancelled and refunded an order', icon: 'block' },
	'return.requested': { text: 'Return requested', icon: 'assignment_return' },
	'return.approved': { text: 'Approved a return', icon: 'thumb_up' },
	'return.rejected': { text: 'Declined a return', icon: 'thumb_down' },
	'return.received': { text: 'Received a return', icon: 'move_to_inbox' },
	'return.completed': { text: 'Completed a return', icon: 'task_alt' },
	// Merchant staff (Phase 4)
	'staff.invited': { text: 'Invited a staff member', icon: 'person_add' },
	'staff.invite_resent': { text: 'Re-sent a staff invite', icon: 'forward_to_inbox' },
	'staff.role_changed': { text: 'Changed a staff role', icon: 'manage_accounts' },
	'staff.disabled': { text: 'Removed a staff member’s access', icon: 'person_off' },
	'staff.enabled': { text: 'Restored a staff member’s access', icon: 'person_check' },
	// Custom domains (Phase 4). domain.verified asks the team to add it in Vercel.
	'domain.added': { text: 'Added a custom domain', icon: 'language' },
	'domain.verified': { text: 'Proved a custom domain: add it in Vercel', icon: 'verified' },
	'domain.active': { text: 'Custom domain is live over HTTPS', icon: 'lock' },
	'domain.removed': { text: 'Removed a custom domain', icon: 'link_off' }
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
