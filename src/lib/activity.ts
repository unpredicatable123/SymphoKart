/**
 * Plain-language labels for audit log actions. Add a line here whenever new
 * code writes a new action, so the Activity page never shows a raw key.
 */
const LABELS: Record<string, { text: string; icon: string }> = {
	'store.onboarded': {
		text: 'Onboarded the store and emailed the payment request',
		icon: 'add_business'
	},
	'store.payment_email_resent': { text: 'Re-sent the payment email', icon: 'qr_code_2' },
	'store.payment_email_failed': {
		text: 'The payment email could not be sent',
		icon: 'unsubscribe'
	},
	'subscription.paid': { text: 'Confirmed the subscription payment', icon: 'payments' },
	'store.invite_sent': { text: 'Sent the owner their invite link', icon: 'forward_to_inbox' },
	'store.invite_resent': { text: 'Re-sent the invite link', icon: 'forward_to_inbox' },
	'store.invite_email_failed': { text: 'The invite email could not be sent', icon: 'unsubscribe' },
	'store.deleted': { text: 'Deleted the store before the owner joined', icon: 'delete' },
	'store.suspended': { text: 'The store went offline', icon: 'block' },
	'store.reinstated': { text: 'Reinstated the store', icon: 'restart_alt' },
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
	'merchant.invite_accepted': { text: 'Accepted the invite and set a password', icon: 'how_to_reg' }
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
