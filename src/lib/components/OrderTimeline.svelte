<script lang="ts">
	import Icon from '$lib/components/Icon.svelte';
	import { EVENT_LABEL } from '$lib/commerce/order-status';
	import { formatDateTime } from '$lib/format';

	/** An order's history, oldest first (Phase 3 order events). */
	let {
		placedAt,
		events
	}: {
		placedAt: Date | string;
		events: { id: string; type: string; message: string; createdAt: Date | string }[];
	} = $props();

	const rows = $derived([
		{ id: 'placed', type: 'placed', message: '', createdAt: placedAt },
		...events
	]);
</script>

<ol class="space-y-0">
	{#each rows as e, i (e.id)}
		{@const label =
			e.type === 'placed'
				? { text: 'Order placed', icon: 'shopping_bag' }
				: (EVENT_LABEL[e.type] ?? { text: e.type, icon: 'radio_button_unchecked' })}
		<li class="relative flex gap-3 pb-4 last:pb-0">
			{#if i < rows.length - 1}
				<span class="absolute top-7 bottom-0 left-[13px] w-px bg-line" aria-hidden="true"></span>
			{/if}
			<span
				class="relative grid size-7 shrink-0 place-items-center rounded-full {i === rows.length - 1
					? 'bg-brand-soft text-brand-ink'
					: 'bg-surface-2 text-ink-mute'}"
				aria-hidden="true"
			>
				<Icon name={label.icon} size={15} />
			</span>
			<div class="min-w-0 pt-0.5">
				<p class="text-ui font-medium text-ink">{label.text}</p>
				{#if e.message}<p class="text-xs text-ink-soft">{e.message}</p>{/if}
				<p class="text-xs text-ink-mute">{formatDateTime(e.createdAt)}</p>
			</div>
		</li>
	{/each}
</ol>
