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
