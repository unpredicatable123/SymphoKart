<script lang="ts">
	import Badge from '$lib/components/Badge.svelte';
	import StoreStatusBadge from '$lib/components/StoreStatusBadge.svelte';
	import { formatDate, relativeTime } from '$lib/format';

	type Row = {
		id: string;
		slug: string;
		name: string;
		host: string;
		status: 'setup' | 'live' | 'suspended';
		createdAt: Date;
		ownerName: string | null;
		ownerEmail: string | null;
		ownerStatus: string | null;
		lastLoginAt: Date | null;
	};

	let { stores, now }: { stores: Row[]; now: number } = $props();
</script>

<div class="card overflow-hidden">
	<div class="overflow-x-auto">
		<table class="w-full text-left">
			<thead>
				<tr class="bg-surface-2">
					{#each ['Store', 'Owner', 'Status', 'Invite', 'Onboarded', 'Last sign-in'] as h, i (h)}
						<th
							scope="col"
							class="px-3.5 py-2.5 text-2xs font-semibold tracking-[0.05em] whitespace-nowrap text-ink-mute uppercase {i >=
							4
								? 'text-right'
								: ''}"
						>
							{h}
						</th>
					{/each}
				</tr>
			</thead>
			<tbody class="divide-y divide-line">
				{#each stores as s (s.id)}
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
							{#if s.ownerStatus === 'active'}
								<Badge tone="success">Accepted</Badge>
							{:else if s.ownerStatus === 'invited'}
								<Badge tone="warning">Pending</Badge>
							{:else}
								<Badge tone="neutral">—</Badge>
							{/if}
						</td>
						<td class="num px-3.5 py-3 whitespace-nowrap">{formatDate(s.createdAt)}</td>
						<td class="num px-3.5 py-3 font-mono text-[11.5px] whitespace-nowrap">
							{s.lastLoginAt ? relativeTime(s.lastLoginAt, now) : 'Never'}
						</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
</div>
