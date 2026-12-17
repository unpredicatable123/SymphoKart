<script lang="ts">
	import { SALES_PERIOD_LABEL, SALES_PERIODS, type SalesPeriod } from '$lib/commerce/sales-period';

	/** How far back the figures go. Kept in the URL, so it can be shared. */
	let { period }: { period: SalesPeriod } = $props();
</script>

<nav
	class="flex rounded-xl border border-line bg-surface p-0.5 text-xs font-medium"
	aria-label="Period"
>
	{#each SALES_PERIODS as p (p)}
		<a
			href="?days={p}"
			data-sveltekit-noscroll
			data-sveltekit-keepfocus
			aria-current={period === p ? 'true' : undefined}
			class="interactive rounded-lg px-3 py-1.5 whitespace-nowrap {period === p
				? 'bg-brand-soft text-brand-ink'
				: 'text-ink-mute hover:text-ink'}"
		>
			{SALES_PERIOD_LABEL[p]}
		</a>
	{/each}
</nav>
