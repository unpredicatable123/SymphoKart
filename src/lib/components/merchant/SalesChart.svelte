<script lang="ts">
	import { formatDate, formatINR, formatNumber } from '$lib/format';

	/**
	 * Net sales per day (one series, brand colour). Columns are capped at
	 * 24px with a rounded top and grow from one baseline; each day's whole
	 * column slot is the hover target. A table view carries every value.
	 */
	let { days }: { days: { day: string; orders: number; netPaise: number }[] } = $props();

	const compact = new Intl.NumberFormat('en-IN', { notation: 'compact', maximumFractionDigits: 1 });

	/** A clean top for the axis: 1, 2, 2.5 or 5 × a power of ten, in rupees. */
	function niceMax(rupees: number) {
		if (rupees <= 0) return 1000;
		const raw = rupees / 3;
		const pow = 10 ** Math.floor(Math.log10(raw));
		const step = [1, 2, 2.5, 5, 10].find((m) => m * pow >= raw)! * pow;
		return step * 3;
	}
	const maxRupees = $derived(niceMax(Math.max(...days.map((d) => d.netPaise / 100), 0)));
	const ticks = $derived([0, 1, 2, 3].map((n) => (maxRupees / 3) * n));
	const empty = $derived(days.every((d) => d.netPaise === 0));

	let hover = $state<number | null>(null);
	const active = $derived(hover == null ? null : days[hover]);
	const shortDate = (iso: string) =>
		new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(
			new Date(`${iso}T00:00:00Z`)
		);
</script>

<div class="relative">
	<div class="flex h-44 gap-2">
		<!-- Y axis: clean, compact rupee ticks in a text token. -->
		<div
			class="relative w-10 shrink-0 text-right text-[10.5px] text-ink-mute tabular-nums"
			aria-hidden="true"
		>
			{#each ticks as t (t)}
				<span class="absolute right-0 -translate-y-1/2" style="bottom: {(t / maxRupees) * 100}%">
					₹{compact.format(t)}
				</span>
			{/each}
		</div>
		<div
			class="relative min-w-0 flex-1"
			role="img"
			aria-label="Net sales per day for the last 30 days. The table below has every value."
		>
			{#each ticks as t (t)}
				<div
					class="absolute inset-x-0 h-px bg-line"
					style="bottom: {(t / maxRupees) * 100}%"
					aria-hidden="true"
				></div>
			{/each}
			<!-- svelte-ignore a11y_no_static_element_interactions -->
			<div class="absolute inset-0 flex items-end" onmouseleave={() => (hover = null)}>
				{#each days as d, i (d.day)}
					<!-- svelte-ignore a11y_no_static_element_interactions -->
					<div
						class="flex h-full flex-1 items-end justify-center px-px {hover === i
							? 'bg-surface-2'
							: ''}"
						onmouseenter={() => (hover = i)}
					>
						{#if d.netPaise > 0}
							<div
								class="w-full max-w-6 rounded-t bg-brand {hover != null && hover !== i
									? 'opacity-60'
									: ''}"
								style="height: max(2px, {(d.netPaise / 100 / maxRupees) * 100}%)"
							></div>
						{/if}
					</div>
				{/each}
			</div>
			{#if empty}
				<p class="absolute inset-0 grid place-items-center text-xs text-ink-mute">
					No paid orders in the last 30 days
				</p>
			{/if}
		</div>
	</div>
	<div class="mt-1.5 flex justify-between pl-12 text-[10.5px] text-ink-mute" aria-hidden="true">
		<span>{shortDate(days[0]!.day)}</span>
		<span>{shortDate(days[Math.floor(days.length / 2)]!.day)}</span>
		<span>Today</span>
	</div>

	{#if active && hover != null}
		<div
			class="pointer-events-none absolute top-0 z-10 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs whitespace-nowrap shadow-md"
			style="left: calc(3rem + (100% - 3rem) * {(hover + 0.5) /
				days.length}); transform: translateX({hover > days.length / 2 ? '-105%' : '5%'})"
		>
			<p class="font-medium text-ink">{formatDate(`${active.day}T12:00:00+05:30`)}</p>
			<p class="text-ink-soft tabular-nums">{formatINR(active.netPaise)} net</p>
			<p class="text-ink-mute tabular-nums">
				{formatNumber(active.orders)} order{active.orders === 1 ? '' : 's'}
			</p>
		</div>
	{/if}

	<details class="mt-3">
		<summary class="cursor-pointer text-xs font-medium text-ink-mute hover:text-ink">
			View as table
		</summary>
		<div class="mt-2 max-h-56 overflow-y-auto rounded-lg border border-line">
			<table class="w-full text-left text-xs">
				<thead class="sticky top-0 bg-surface-2 text-ink-mute">
					<tr>
						<th class="px-3 py-1.5 font-medium">Day</th>
						<th class="px-3 py-1.5 text-right font-medium">Orders</th>
						<th class="px-3 py-1.5 text-right font-medium">Net sales</th>
					</tr>
				</thead>
				<tbody class="divide-y divide-line text-ink-soft">
					{#each [...days].reverse() as d (d.day)}
						<tr>
							<td class="px-3 py-1.5">{formatDate(`${d.day}T12:00:00+05:30`)}</td>
							<td class="px-3 py-1.5 text-right tabular-nums">{d.orders}</td>
							<td class="px-3 py-1.5 text-right tabular-nums">{formatINR(d.netPaise)}</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	</details>
</div>
