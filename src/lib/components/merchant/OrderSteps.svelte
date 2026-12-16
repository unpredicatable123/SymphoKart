<script lang="ts">
	import Icon from '$lib/components/Icon.svelte';
	import { formatDateTime } from '$lib/format';

	/** Where an order is on its way: paid, packed, shipped, delivered. */
	let {
		order
	}: {
		order: {
			status: 'pending' | 'paid' | 'cancelled';
			fulfilment: 'unfulfilled' | 'packed' | 'shipped' | 'delivered';
			paidAt: Date | null;
			packedAt: Date | null;
			shippedAt: Date | null;
			deliveredAt: Date | null;
		};
	} = $props();

	const reached = $derived(
		order.status === 'pending'
			? 0
			: { unfulfilled: 1, packed: 2, shipped: 3, delivered: 4 }[order.fulfilment]
	);
	const steps = $derived([
		{ label: 'Paid', icon: 'payments', at: order.paidAt },
		{ label: 'Packed', icon: 'inventory_2', at: order.packedAt },
		{ label: 'Shipped', icon: 'local_shipping', at: order.shippedAt },
		{ label: 'Delivered', icon: 'where_to_vote', at: order.deliveredAt }
	]);
</script>

<ol class="isolate grid grid-cols-4" aria-label="Order progress">
	{#each steps as s, i (s.label)}
		{@const done = i < reached}
		{@const now = i === reached && order.status !== 'cancelled'}
		<li
			class="relative flex flex-col items-center text-center"
			aria-current={now ? 'step' : undefined}
		>
			{#if i}
				<span
					class="absolute top-4 right-1/2 h-0.5 w-full -translate-y-1/2 {done
						? 'bg-brand'
						: 'bg-line-2'}"
					aria-hidden="true"
				></span>
			{/if}
			<span
				class="relative z-10 grid size-8 place-items-center rounded-full {done
					? 'bg-brand text-white'
					: now
						? 'bg-brand-soft text-brand-ink ring-2 ring-brand/40'
						: 'bg-surface-3 text-ink-mute'}"
			>
				<Icon name={done ? 'check' : s.icon} size={17} />
			</span>
			<span class="mt-1.5 text-ui font-semibold {done || now ? 'text-ink' : 'text-ink-mute'}">
				{s.label}<span class="sr-only">{done ? ', done' : now ? ', next' : ''}</span>
			</span>
			<span class="px-1 text-meta text-ink-mute">{done && s.at ? formatDateTime(s.at) : ' '}</span>
		</li>
	{/each}
</ol>
