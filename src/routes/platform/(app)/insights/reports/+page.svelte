<script lang="ts">
	import PageHeader from '$lib/components/PageHeader.svelte';
	import Icon from '$lib/components/Icon.svelte';
	import { REPORTS, type ReportKey } from '$lib/reports';

	const keys = Object.keys(REPORTS) as ReportKey[];
</script>

<svelte:head><title>Reports · Sympho Admin</title></svelte:head>

<div class="space-y-6">
	<PageHeader title="Reports" />

	<ul class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
		{#each keys as k (k)}
			<li>
				<a
					href="/insights/reports/{k}"
					class="card interactive group flex h-full flex-col gap-4 p-5 hover:border-ink-faint"
				>
					<span class="grid size-10 place-items-center rounded-xl bg-brand-soft text-brand-ink">
						<Icon name={REPORTS[k].icon} size={20} />
					</span>
					<span class="flex-1">
						<span class="block text-ui font-semibold text-ink">{REPORTS[k].label}</span>
						<span class="mt-0.5 block text-meta text-ink-mute">{REPORTS[k].about}</span>
					</span>
					<span
						class="inline-flex items-center gap-1 text-xs font-semibold text-brand-strong group-hover:gap-1.5"
					>
						Open <Icon name="arrow_forward" size={16} />
					</span>
				</a>
			</li>
		{/each}
	</ul>
</div>
