<script lang="ts">
	import { formatINR, formatNumber } from '$lib/format';
	import type { Bucket } from '$lib/commerce/sales-period';

	/**
	 * Net sales per day, week or month. Columns are this period; the short line
	 * across each is the same stretch of the period before, on the same axis.
	 * Each whole slot answers to the pointer, and a table has every value.
	 */
	let { buckets, beforeLabel }: { buckets: Bucket[]; beforeLabel: string } = $props();

	const compact = new Intl.NumberFormat('en-IN', { notation: 'compact', maximumFractionDigits: 1 });
	const day = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' });
	const show = (iso: string) => day.format(new Date(`${iso}T00:00:00Z`));
	const label = (b: Bucket) =>
		b.from === b.to ? show(b.from) : `${show(b.from)} to ${show(b.to)}`;

	/** A clean top for the axis: 1, 2, 2.5 or 5 × a power of ten, in rupees. */
	const max = $derived.by(() => {
		const top = Math.max(...buckets.flatMap((b) => [b.netPaise, b.previousPaise])) / 100;
		if (top <= 0) return 1000;
		const raw = top / 4;
		const pow = 10 ** Math.floor(Math.log10(raw));
		return [1, 2, 2.5, 5, 10].find((m) => m * pow >= raw)! * pow * 4;
	});
	const ticks = $derived([0, 1, 2, 3, 4].map((n) => (max / 4) * n));
	const height = (paise: number) => `${Math.max(0, (paise / 100 / max) * 100)}%`;

	let hover = $state<number | null>(null);
	const active = $derived(hover === null ? null : buckets[hover]);
	const marks = $derived(
		[...new Set([0, Math.floor((buckets.length - 1) / 2), buckets.length - 1])].map((i) => ({
			i,
			text: i === buckets.length - 1 ? 'Today' : show(buckets[i]!.from)
		}))
	);
</script>

<div>
	<div class="mb-7 flex flex-wrap gap-x-5 gap-y-1 text-xs text-ink-soft">
		<span class="inline-flex items-center gap-1.5">
			<span class="h-2.5 w-2.5 rounded-sm bg-brand" aria-hidden="true"></span> This period
		</span>
		<span class="inline-flex items-center gap-1.5">
			<span class="h-0.5 w-3.5 bg-ink-mute" aria-hidden="true"></span>
			{beforeLabel}
		</span>
	</div>

	<div class="relative">
		<div class="flex h-60 gap-2">
			<div
				class="relative w-11 shrink-0 text-right text-[10.5px] text-ink-mute tabular-nums"
				aria-hidden="true"
			>
				{#each ticks as t (t)}
					<span class="absolute right-0 -translate-y-1/2" style="bottom: {(t / max) * 100}%">
						₹{compact.format(t)}
					</span>
				{/each}
			</div>
			<div
				class="relative min-w-0 flex-1"
				role="img"
				aria-label="Net sales over the period, beside the period before. The table below has every value."
			>
				{#each ticks as t (t)}
					<div class="absolute inset-x-0 h-px bg-line" style="bottom: {(t / max) * 100}%"></div>
				{/each}
				<!-- svelte-ignore a11y_no_static_element_interactions -->
				<div class="absolute inset-0 flex" onpointerleave={() => (hover = null)}>
					{#each buckets as b, i (b.from)}
						<!-- svelte-ignore a11y_no_static_element_interactions -->
						<div
							class="relative flex h-full flex-1 items-end justify-center px-px {hover === i
								? 'bg-ink/5'
								: ''}"
							onpointerenter={() => (hover = i)}
						>
							{#if b.netPaise > 0}
								<div
									class="w-full max-w-6 rounded-t bg-brand"
									style="height: max(2px, {height(b.netPaise)})"
								></div>
							{/if}
							{#if b.previousPaise > 0}
								<!-- The surface ring keeps the line visible across a column. -->
								<div
									class="absolute left-1/2 h-0.5 w-[calc(100%-2px)] max-w-8 -translate-x-1/2 translate-y-1/2 bg-ink-mute ring-1 ring-surface"
									style="bottom: {height(b.previousPaise)}"
								></div>
							{/if}
						</div>
					{/each}
				</div>
			</div>
		</div>
		<div class="relative mt-2 ml-13 h-4 text-[10.5px] text-ink-mute" aria-hidden="true">
			{#each marks as m (m.i)}
				<span
					class="absolute whitespace-nowrap {m.i === 0
						? 'left-0'
						: m.i === buckets.length - 1
							? 'right-0'
							: '-translate-x-1/2'}"
					style={m.i === 0 || m.i === buckets.length - 1
						? ''
						: `left: ${((m.i + 0.5) / buckets.length) * 100}%`}
				>
					{m.text}
				</span>
			{/each}
		</div>

		{#if active && hover !== null}
			<div
				class="pointer-events-none absolute top-0 z-10 rounded-lg border border-line bg-elevated px-3 py-2 text-xs whitespace-nowrap shadow-md"
				style="left: calc(3.25rem + (100% - 3.25rem) * {(hover + 0.5) /
					buckets.length}); transform: translateX({hover >= buckets.length / 2
					? 'calc(-100% - 12px)'
					: '12px'})"
			>
				<p class="font-medium text-ink">{label(active)}</p>
				<p class="mt-0.5 text-ink-soft tabular-nums">
					{formatINR(active.netPaise)} from {formatNumber(active.orders)}
					{active.orders === 1 ? 'order' : 'orders'}
				</p>
				<p class="text-ink-mute tabular-nums">{formatINR(active.previousPaise)} before</p>
			</div>
		{/if}
	</div>

	<details class="mt-4">
		<summary class="cursor-pointer text-xs font-medium text-ink-mute hover:text-ink">
			View as table
		</summary>
		<div class="mt-2 max-h-64 overflow-auto rounded-lg border border-line">
			<table class="w-full text-left text-xs">
				<thead class="sticky top-0 bg-surface-2 text-ink-mute">
					<tr>
						<th scope="col" class="px-3 py-1.5 font-medium">Dates</th>
						<th scope="col" class="px-3 py-1.5 text-right font-medium">Orders</th>
						<th scope="col" class="px-3 py-1.5 text-right font-medium">Net sales</th>
						<th scope="col" class="px-3 py-1.5 text-right font-medium">Before</th>
					</tr>
				</thead>
				<tbody class="divide-y divide-line text-ink-soft tabular-nums">
					{#each [...buckets].reverse() as b (b.from)}
						<tr>
							<td class="px-3 py-1.5 whitespace-nowrap">{label(b)}</td>
							<td class="px-3 py-1.5 text-right">{formatNumber(b.orders)}</td>
							<td class="px-3 py-1.5 text-right">{formatINR(b.netPaise)}</td>
							<td class="px-3 py-1.5 text-right">{formatINR(b.previousPaise)}</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	</details>
</div>
