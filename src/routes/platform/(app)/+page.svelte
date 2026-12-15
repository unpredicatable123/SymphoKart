<script lang="ts">
	import Button from '$lib/components/Button.svelte';
	import StatTile from '$lib/components/StatTile.svelte';
	import EmptyState from '$lib/components/EmptyState.svelte';
	import StoresTable from './stores/StoresTable.svelte';
	import { firstName, greeting } from '$lib/format';

	let { data } = $props();
</script>

<svelte:head><title>Dashboard · Sympho Admin</title></svelte:head>

<div class="space-y-8">
	<header class="flex flex-wrap items-end justify-between gap-6">
		<div>
			<h1
				class="text-[clamp(1.75rem,3vw,2.25rem)] leading-tight font-semibold tracking-[-0.03em] text-ink"
			>
				{greeting(data.now)}, {firstName(data.user.name)}
			</h1>
			<p class="mt-1 max-w-2xl text-sm text-ink-mute">
				Every store on SymphoKart, and the merchants still to finish setting up.
			</p>
		</div>
		<Button href="/stores/new" icon="add_business">Onboard merchant</Button>
	</header>

	<section class="stagger grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Key figures">
		<StatTile label="Stores" value={data.counts.total} icon="storefront" />
		<StatTile
			label="Setting up"
			value={data.counts.setup}
			icon="construction"
			tone="var(--color-brand-deep)"
		/>
		<StatTile
			label="Live"
			value={data.counts.live}
			icon="radio_button_checked"
			tone="var(--color-info)"
		/>
		<StatTile
			label="Invites pending"
			value={data.counts.pendingInvites}
			icon="mark_email_unread"
			tone="var(--color-warning)"
			hint="Owners who have not set a password yet"
		/>
	</section>

	<section class="space-y-3">
		<div class="flex items-end justify-between gap-4">
			<div>
				<h2 class="section-title">Recently onboarded</h2>
				<p class="section-sub">The newest stores first.</p>
			</div>
			{#if data.recent.length}
				<a href="/stores" class="link-underline text-xs font-semibold text-brand-strong">
					All stores
				</a>
			{/if}
		</div>

		{#if data.recent.length}
			<StoresTable stores={data.recent} now={data.now} />
		{:else}
			<EmptyState icon="storefront" title="No stores yet">
				Onboard the first merchant to create their store and send them an invite.
				{#snippet action()}
					<Button href="/stores/new" icon="add_business">Onboard merchant</Button>
				{/snippet}
			</EmptyState>
		{/if}
	</section>
</div>
