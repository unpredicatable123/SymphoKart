import type { HostTarget } from '$lib/tenant/host';
import type { PlatformSessionUser } from '$lib/server/identity/platform';
import type { MerchantSessionUser } from '$lib/server/identity/merchant';

declare global {
	namespace App {
		interface Locals {
			/** What the request's host points at. Set in hooks.server.ts. */
			host: HostTarget;
			/** The store resolved from the host; null on non-store hosts or an unknown store. */
			store: {
				id: string;
				slug: string;
				name: string;
				status: 'setup' | 'live' | 'suspended' | 'awaiting_payment';
			} | null;
			/** Signed-in Sympho Admin user (admin.* host only). */
			platformUser: PlatformSessionUser | null;
			/** The current Sympho Admin session's id (the token's hash), for the sessions list. */
			platformSessionId: string | null;
			/** Signed-in merchant (store host, /admin only), always of `store`. */
			merchantUser: MerchantSessionUser | null;
		}
		// interface Error {}
		// interface PageData {}
		// interface PageState {}
		// interface Platform {}
	}
}

export {};
