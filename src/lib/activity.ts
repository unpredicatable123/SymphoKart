/**
 * Plain-language labels for audit log actions. Add a line here whenever new
 * code writes a new action, so the Activity page never shows a raw key.
 */
const LABELS: Record<string, { text: string; icon: string }> = {
	'store.onboarded': {
		text: 'Onboarded the store and emailed the payment request',
		icon: 'add_business'
	},
	'store.signed_up': {
		text: 'Signed up on symphokart.com and was emailed the payment request',
		icon: 'person_add'
	},
	'store.payment_email_resent': { text: 'Re-sent the payment email', icon: 'qr_code_2' },
	'store.payment_email_failed': {
		text: 'The payment email could not be sent',
		icon: 'unsubscribe'
	},
	'subscription.paid': { text: 'Confirmed the subscription payment', icon: 'payments' },
	'subscription.renewed': { text: 'Confirmed a renewal payment', icon: 'autorenew' },
	'subscription.renewal_requested': { text: 'Asked to renew the subscription', icon: 'autorenew' },
	'subscription.renewal_cancelled': { text: 'Cancelled a renewal request', icon: 'event_busy' },
	'store.invite_sent': { text: 'Sent the owner their invite link', icon: 'forward_to_inbox' },
	'store.invite_resent': { text: 'Re-sent the invite link', icon: 'forward_to_inbox' },
	'store.invite_email_failed': { text: 'The invite email could not be sent', icon: 'unsubscribe' },
	'store.deleted': { text: 'Deleted the store before the owner joined', icon: 'delete' },
	'store.suspended': { text: 'The store went offline', icon: 'block' },
	'store.reinstated': { text: 'Reinstated the store', icon: 'restart_alt' },
	'plan.created': { text: 'Added a subscription plan', icon: 'sell' },
	'plan.updated': { text: 'Edited a subscription plan', icon: 'edit' },
	'plan.retired': { text: 'Suspended a subscription plan', icon: 'pause_circle' },
	'plan.restored': { text: 'Activated a subscription plan', icon: 'play_circle' },
	'plan.deleted': { text: 'Deleted a subscription plan', icon: 'delete' },
	'invoice.issued': { text: 'Issued the subscription invoice', icon: 'receipt_long' },
	'invoice.resent': { text: 'Emailed the invoice again', icon: 'forward_to_inbox' },
	'invoice.email_failed': { text: 'The invoice email could not be sent', icon: 'unsubscribe' },
	'support.requested': { text: 'Asked for support access', icon: 'support_agent' },
	'support.cancelled': { text: 'Withdrew a support access request', icon: 'undo' },
	'support.approved': { text: 'Approved support access', icon: 'verified_user' },
	'support.extended': { text: 'Added time to support access', icon: 'more_time' },
	'support.declined': { text: 'Declined support access', icon: 'gpp_bad' },
	'support.ended': { text: 'Ended support access', icon: 'block' },
	'support.entered': { text: 'Opened the store with support access', icon: 'login' },
	'support.viewed': { text: 'Viewed a page with support access', icon: 'visibility' },
	'support.left': { text: 'Left the store', icon: 'logout' },
	'ticket.created': { text: 'Raised a support ticket', icon: 'contact_support' },
	'ticket.replied': { text: 'Replied to a support ticket', icon: 'reply' },
	'ticket.replied_resolved': { text: 'Replied and resolved a ticket', icon: 'task_alt' },
	'ticket.resolved': { text: 'Marked a ticket resolved', icon: 'task_alt' },
	'ticket.resolved_emailed': {
		text: 'Resolved a ticket and emailed the merchant',
		icon: 'task_alt'
	},
	'ticket.reopened': { text: 'Reopened a ticket', icon: 'undo' },
	'ticket.updated': { text: 'Updated a ticket', icon: 'edit' },
	'billing.settings_updated': { text: 'Changed the billing settings', icon: 'tune' },
	'report.downloaded': { text: 'Downloaded a report', icon: 'download' },
	'platform.signed_in': { text: 'Signed in to Sympho Admin', icon: 'login' },
	'platform.sign_in_failed': { text: 'Failed to sign in to Sympho Admin', icon: 'gpp_maybe' },
	'platform.two_step_failed': { text: 'Entered a wrong two-step code', icon: 'gpp_maybe' },
	'platform.profile_updated': { text: 'Updated their profile', icon: 'badge' },
	'platform.password_changed': { text: 'Changed their password', icon: 'password' },
	'platform.password_reset_requested': {
		text: 'Asked for a password reset link',
		icon: 'lock_reset'
	},
	'platform.password_reset': { text: 'Reset their password by email', icon: 'lock_reset' },
	'platform.sessions_revoked': { text: 'Signed out other sessions', icon: 'devices' },
	'platform.two_step_enabled': { text: 'Turned on two-step login', icon: 'verified_user' },
	'platform.two_step_disabled': { text: 'Turned off two-step login', icon: 'remove_moderator' },
	'platform.backup_codes_regenerated': { text: 'Made new backup codes', icon: 'key' },
	'platform.two_step_reset': {
		text: 'Password and two-step login reset from the command line',
		icon: 'terminal'
	},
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
	'catalog.stock_added': { text: 'Added stock', icon: 'warehouse' },
	'expense.saved': { text: 'Recorded an expense', icon: 'payments' },
	'expense.deleted': { text: 'Deleted an expense', icon: 'payments' },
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
	'store.logo_updated': { text: 'Changed the store logo', icon: 'image' },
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
	'referral.updated': { text: 'Changed the referral programme', icon: 'redeem' },
	'offer.deleted': { text: 'Deleted an offer', icon: 'delete' },
	'order.paid': { text: 'Order paid', icon: 'receipt_long' },
	'order.cancelled': { text: 'Cancelled an unpaid order', icon: 'block' },
	'order.packed': { text: 'Packed an order', icon: 'inventory_2' },
	'order.shipped': { text: 'Shipped an order', icon: 'local_shipping' },
	'order.tracking_updated': { text: 'Changed tracking details', icon: 'edit_location' },
	'order.delivered': { text: 'Marked an order delivered', icon: 'where_to_vote' },
	'order.refunded': { text: 'Refunded an order', icon: 'currency_rupee' },
	'order.cancelled_refunded': { text: 'Cancelled and refunded an order', icon: 'block' },
	'order.manual_created': { text: 'Entered an order by hand', icon: 'edit_note' },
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
