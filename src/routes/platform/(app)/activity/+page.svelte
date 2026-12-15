<script lang="ts">
	import PageHeader from '$lib/components/PageHeader.svelte';
	import ActivityList from '$lib/components/ActivityList.svelte';
	import EmptyState from '$lib/components/EmptyState.svelte';
	import Button from '$lib/components/Button.svelte';

	let { data } = $props();
</script>

<svelte:head><title>Activity · Sympho Admin</title></svelte:head>

<div class="mx-auto max-w-4xl space-y-6">
	<PageHeader
		title="Activity"
		description="Who did what, and when: onboarding, invites, sign-ins and store status changes across the platform."
	/>

	{#if data.entries.length}
		<section class="card overflow-hidden">
			<ActivityList entries={data.entries} now={data.now} />
		</section>
		<nav class="flex items-center justify-between gap-3" aria-label="Activity pages">
			{#if data.before}
				<Button href="/activity" variant="secondary" icon="vertical_align_top">Newest</Button>
			{:else}
				<span></span>
			{/if}
			{#if data.olderCursor}
				<Button
					href="/activity?before={data.olderCursor}"
					variant="secondary"
					trailingIcon="arrow_forward"
				>
					Older
				</Button>
			{/if}
		</nav>
	{:else}
		<EmptyState icon="history" title="No activity yet">
			Events appear here as the team onboards merchants and people sign in.
		</EmptyState>
	{/if}
</div>
