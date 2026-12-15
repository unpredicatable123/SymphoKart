<script lang="ts">
	import { enhance } from '$app/forms';
	import Badge from '$lib/components/Badge.svelte';
	import Button from '$lib/components/Button.svelte';
	import StoreStatusBadge from '$lib/components/StoreStatusBadge.svelte';
	import { formatDate, relativeTime } from '$lib/format';
	import { inviteState } from '$lib/invite';

	type Row = {
		id: string;
		slug: string;
		name: string;
		host: string;
		status: 'setup' | 'live' | 'suspended' | 'awaiting_payment';
		createdAt: Date;
		ownerName: string | null;
		ownerEmail: string | null;
		ownerStatus: string | null;
		lastLoginAt: Date | null;
		inviteExpiresAt: Date | string | null;
	};

	/**
	 * Stores with their invite state. Unpaid stores get "Resend payment email"
	 * and "Delete"; rows whose owner has not accepted get "Resend link" and
	 * "Delete". The page must offer the resendPayment, resendInvite and
	 * deleteStore actions (see pending-store-actions.ts).
	 */
	let { stores, now }: { stores: Row[]; now: number } = $props();

	let busy = $state<string | null>(null);
	let confirmDelete = $state<string | null>(null);

	const track = (key: string) => () => {
		busy = key;
		return async ({ update }: { update: () => Promise<void> }) => {
			await update();
			busy = null;
			confirmDelete = null;
		};
	};
</script>

<div class="card overflow-hidden">
	<div class="overflow-x-auto">
		<table class="w-full text-left">
			<thead>
				<tr class="bg-surface-2">
					{#each ['Store', 'Owner', 'Status', 'Invite', 'Onboarded', 'Last sign-in', ''] as h, i (i)}
						<th
							scope="col"
							class="px-3.5 py-2.5 text-2xs font-semibold tracking-[0.05em] whitespace-nowrap text-ink-mute uppercase {i >=
							4
								? 'text-right'
								: ''}"
						>
							{#if h}{h}{:else}<span class="sr-only">Actions</span>{/if}
						</th>
					{/each}
				</tr>
			</thead>
			<tbody class="divide-y divide-line">
				{#each stores as s (s.id)}
					{@const unpaid = s.status === 'awaiting_payment'}
					{@const invite = unpaid ? 'none' : inviteState(s.ownerStatus, s.inviteExpiresAt, now)}
					<tr class="group relative text-ui text-ink-soft hover:bg-surface-2">
						<td class="px-3.5 py-3">
							<a href="/stores/{s.id}" class="font-semibold text-ink after:absolute after:inset-0">
								{s.name}
							</a>
							<div class="font-mono text-[11.5px] text-ink-mute">{s.host}</div>
						</td>
						<td class="px-3.5 py-3">
							<div class="text-ink">{s.ownerName ?? '—'}</div>
							<div class="text-meta text-ink-mute">{s.ownerEmail ?? ''}</div>
						</td>
						<td class="px-3.5 py-3"><StoreStatusBadge status={s.status} /></td>
						<td class="px-3.5 py-3">
							{#if unpaid}
								<Badge tone="neutral">After payment</Badge>
							{:else if invite === 'accepted'}
								<Badge tone="success">Accepted</Badge>
							{:else if invite === 'active'}
								<Badge tone="warning">Pending (active)</Badge>
							{:else if invite === 'inactive'}
								<Badge tone="danger">Pending (inactive)</Badge>
							{:else}
								<Badge tone="neutral">—</Badge>
							{/if}
						</td>
						<td class="num px-3.5 py-3 whitespace-nowrap">{formatDate(s.createdAt)}</td>
						<td class="num px-3.5 py-3 font-mono text-[11.5px] whitespace-nowrap">
							{s.lastLoginAt ? relativeTime(s.lastLoginAt, now) : 'Never'}
						</td>
						<td class="px-3.5 py-3 text-right">
							{#if unpaid || invite === 'active' || invite === 'inactive'}
								<!-- relative z-10: above the row-wide link -->
								<div class="relative z-10 flex items-center justify-end gap-1.5">
									{#if confirmDelete === s.id}
										<span class="text-xs whitespace-nowrap text-ink-mute">Delete store?</span>
										<Button size="sm" variant="secondary" onclick={() => (confirmDelete = null)}>
											Cancel
										</Button>
										<form method="POST" action="?/deleteStore" use:enhance={track(`del-${s.id}`)}>
											<input type="hidden" name="storeId" value={s.id} />
											<Button
												type="submit"
												size="sm"
												variant="destructive"
												loading={busy === `del-${s.id}`}
											>
												Yes, delete
											</Button>
										</form>
									{:else if unpaid}
										<form method="POST" action="?/resendPayment" use:enhance={track(`pay-${s.id}`)}>
											<input type="hidden" name="storeId" value={s.id} />
											<Button
												type="submit"
												size="sm"
												variant="secondary"
												icon="qr_code_2"
												loading={busy === `pay-${s.id}`}
											>
												Resend payment email
											</Button>
										</form>
										<Button
											size="sm"
											variant="destructive"
											icon="delete"
											aria-label="Delete {s.name}"
											title="Delete this unpaid store"
											onclick={() => (confirmDelete = s.id)}
										>
											Delete
										</Button>
									{:else}
										<form method="POST" action="?/resendInvite" use:enhance={track(`re-${s.id}`)}>
											<input type="hidden" name="storeId" value={s.id} />
											<Button
												type="submit"
												size="sm"
												variant="secondary"
												icon="forward_to_inbox"
												loading={busy === `re-${s.id}`}
											>
												Resend link
											</Button>
										</form>
										<Button
											size="sm"
											variant="destructive"
											icon="delete"
											aria-label="Delete {s.name}"
											title="Delete this store and its invite"
											onclick={() => (confirmDelete = s.id)}
										>
											Delete
										</Button>
									{/if}
								</div>
							{/if}
						</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
</div>
