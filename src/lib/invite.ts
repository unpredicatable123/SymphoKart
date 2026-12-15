/**
 * An owner's invite, as Sympho Admin shows it:
 * - accepted: the owner set a password
 * - active:   "Pending (active)", the link still works
 * - inactive: "Pending (inactive)", the link expired (or there is none)
 */
export type InviteState = 'accepted' | 'active' | 'inactive' | null;

export function inviteState(
	ownerStatus: string | null,
	expiresAt: Date | string | null | undefined,
	now: number
): InviteState {
	if (ownerStatus === 'active') return 'accepted';
	if (ownerStatus !== 'invited') return null;
	return expiresAt && new Date(expiresAt).getTime() > now ? 'active' : 'inactive';
}
