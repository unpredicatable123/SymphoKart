<script lang="ts">
	import { formatINR, formatNumber } from '$lib/format';

	/**
	 * Subscription revenue (before GST) per IST month, one series in the
	 * brand colour. Columns are capped at 28px with a rounded top and grow
	 * from one baseline; the whole month slot is the hover target. A table
	 * view carries every value.
	 */
	let {
		months
	}: {
		months: { month: string; taxablePaise: number; gstPaise: number; invoices: number }[];
	} = $props();

	const compact = new Intl.NumberFormat('en-IN', { notation: 'compact', maximumFractionDigits: 1 });

	/** A clean top for the axis: 1, 2, 2.5 or 5 × a power of ten, in rupees. */
	function niceMax(rupees: number) {
		if (rupees <= 0) return 10000;
		const raw = rupees / 3;
		const pow = 10 ** Math.floor(Math.log10(raw));
		const step = [1, 2, 2.5, 5, 10].find((m) => m * pow >= raw)! * pow;
		return step * 3;
	}
	const maxRupees = $derived(niceMax(Math.max(...months.map((m) => m.taxablePaise / 100), 0)));
	const ticks = $derived([0, 1, 2, 3].map((n) => (maxRupees / 3) * n));
	const empty = $derived(months.every((m) => m.taxablePaise === 0));

	const monthName = (key: string, style: 'short' | 'long' = 'short') => {
		const [y, m] = key.split('-').map(Number);
		return new Intl.DateTimeFormat('en-IN', {
			month: style,
			year: style === 'long' ? 'numeric' : undefined,
			timeZone: 'UTC'
		}).format(new Date(Date.UTC(y!, m! - 1, 15)));
	};

	let hover = $state<number | null>(null);
	const active = $derived(hover == null ? null : months[hover]);
</script>

<div class="relative">
	<div class="flex h-48 gap-2">
		<div
			class="relative w-12 shrink-0 text-right text-[10.5px] text-ink-mute tabular-nums"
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
			aria-label="Subscription revenue before GST for each of the last 12 months. The table below has every value."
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
				{#each months as m, i (m.month)}
					<!-- svelte-ignore a11y_no_static_element_interactions -->
					<div
						class="flex h-full flex-1 items-end justify-center px-0.5 {hover === i
							? 'bg-surface-2'
							: ''}"
						onmouseenter={() => (hover = i)}
					>
						{#if m.taxablePaise > 0}
							<div
								class="w-full max-w-7 rounded-t bg-brand {hover != null && hover !== i
									? 'opacity-60'
									: ''}"
								style="height: max(2px, {(m.taxablePaise / 100 / maxRupees) * 100}%)"
							></div>
						{/if}
					</div>
				{/each}
			</div>
			{#if empty}
				<p class="absolute inset-0 grid place-items-center text-xs text-ink-mute">
					No invoices in the last 12 months
				</p>
			{/if}
		</div>
	</div>
	<div class="mt-1.5 flex pl-14 text-[10.5px] text-ink-mute" aria-hidden="true">
		{#each months as m (m.month)}
			<span class="flex-1 text-center">{monthName(m.month)}</span>
		{/each}
	</div>

	{#if active && hover != null}
		<div
			class="pointer-events-none absolute top-0 z-10 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs whitespace-nowrap shadow-md"
			style="left: calc(3.5rem + (100% - 3.5rem) * {(hover + 0.5) /
				months.length}); transform: translateX({hover > months.length / 2 ? '-105%' : '5%'})"
		>
			<p class="font-medium text-ink">{monthName(active.month, 'long')}</p>
			<p class="text-ink-soft tabular-nums">{formatINR(active.taxablePaise)} before GST</p>
			<p class="text-ink-mute tabular-nums">+ {formatINR(active.gstPaise)} GST</p>
			<p class="text-ink-mute tabular-nums">
				{formatNumber(active.invoices)} invoice{active.invoices === 1 ? '' : 's'}
			</p>
		</div>
	{/if}

	<details class="mt-3">
		<summary class="cursor-pointer text-xs font-medium text-ink-mute hover:text-ink">
			View as table
		</summary>
		<div class="mt-2 overflow-x-auto rounded-lg border border-line">
			<table class="w-full text-left text-xs">
				<thead class="bg-surface-2 text-ink-mute">
					<tr>
						<th class="px-3 py-1.5 font-medium">Month</th>
						<th class="px-3 py-1.5 text-right font-medium">Invoices</th>
						<th class="px-3 py-1.5 text-right font-medium">Before GST</th>
						<th class="px-3 py-1.5 text-right font-medium">GST</th>
						<th class="px-3 py-1.5 text-right font-medium">Total</th>
					</tr>
				</thead>
				<tbody class="divide-y divide-line text-ink-soft">
					{#each [...months].reverse() as m (m.month)}
						<tr>
							<td class="px-3 py-1.5">{monthName(m.month, 'long')}</td>
							<td class="px-3 py-1.5 text-right tabular-nums">{m.invoices}</td>
							<td class="px-3 py-1.5 text-right tabular-nums">{formatINR(m.taxablePaise)}</td>
							<td class="px-3 py-1.5 text-right tabular-nums">{formatINR(m.gstPaise)}</td>
							<td class="px-3 py-1.5 text-right tabular-nums">
								{formatINR(m.taxablePaise + m.gstPaise)}
							</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	</details>
</div>
