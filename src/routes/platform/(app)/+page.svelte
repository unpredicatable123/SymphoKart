<script lang="ts">
	import { enhance } from '$app/forms';
	import Button from '$lib/components/Button.svelte';
	import StatTile from '$lib/components/StatTile.svelte';
	import EmptyState from '$lib/components/EmptyState.svelte';
	import Alert from '$lib/components/Alert.svelte';
	import Icon from '$lib/components/Icon.svelte';
	import ActivityList from '$lib/components/ActivityList.svelte';
	import StoresTable from './stores/StoresTable.svelte';
	import { firstName, greeting } from '$lib/format';

	let { data, form } = $props();
	let sending = $state<string | null>(null);

	const growthHint = $derived(
		`+${data.growth.thisWeek} this week · +${data.growth.thisMonth} this month (last month ${data.growth.lastMonth})`
	);
	const toneClass = { danger: 'text-danger-strong', warning: 'text-warn-ink' } as const;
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

	{#if form?.message}
		<Alert tone={form.tone}>{form.message}</Alert>
	{/if}

	<!-- Needs attention -->
	{#if data.alerts.length}
		<section class="card overflow-hidden" aria-labelledby="attention-title">
			<div class="flex items-center gap-2 px-5 py-4 sm:px-6">
				<Icon name="notification_important" size={18} class="text-warn-ink" />
				<h2 id="attention-title" class="section-title">Needs attention</h2>
				<span
					class="rounded-full bg-warn-soft px-2 py-0.5 text-meta font-semibold text-warn-ink tabular-nums"
				>
					{data.alerts.length}
				</span>
			</div>
			<ul class="divide-y divide-line border-t border-line">
				{#each data.alerts as a (a.key)}
					<li class="flex flex-wrap items-center gap-x-3 gap-y-2 px-5 py-3 sm:px-6">
						<Icon name={a.icon} size={18} class="shrink-0 {toneClass[a.tone]}" />
						<p class="min-w-0 flex-1 text-ui text-ink-soft">
							{#if a.storeId && a.storeName}
								<a
									href="/stores/{a.storeId}"
									class="font-semibold text-ink hover:text-brand-strong"
								>
									{a.storeName}
								</a>
								<span class="text-ink-mute"> · </span>
							{/if}
							{a.text}
						</p>
						{#if a.action === 'resend' && a.storeId}
							<form
								method="POST"
								action="?/resendInvite"
								use:enhance={() => {
									sending = a.storeId;
									return async ({ update }) => {
										await update();
										sending = null;
									};
								}}
							>
								<input type="hidden" name="storeId" value={a.storeId} />
								<Button
									type="submit"
									size="sm"
									variant="secondary"
									icon="forward_to_inbox"
									loading={sending === a.storeId}
								>
									Resend link
								</Button>
							</form>
						{:else if a.action === 'payment' && a.storeId}
							<Button href="/stores/{a.storeId}" size="sm" variant="secondary" icon="payments">
								Record payment
							</Button>
						{:else if a.action === 'open' && a.storeId}
							<Button href="/stores/{a.storeId}" size="sm" variant="secondary">Open store</Button>
						{:else if a.action === 'activity'}
							<Button href="/activity" size="sm" variant="secondary">View activity</Button>
						{/if}
					</li>
				{/each}
			</ul>
		</section>
	{:else if data.counts.total}
		<p class="flex items-center gap-2 text-ui text-ink-mute">
			<Icon name="check_circle" size={18} class="text-brand-strong" />
			All clear: no payments, invites or stores need attention.
		</p>
	{/if}

	<section class="stagger grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-label="Key figures">
		<StatTile label="Stores" value={data.counts.total} icon="storefront" hint={growthHint} />
		<StatTile
			label="Awaiting payment"
			value={data.counts.awaitingPayment}
			icon="qr_code_2"
			tone={data.counts.awaitingPayment ? 'var(--color-warning)' : 'var(--color-ink-mute)'}
			hint="Payment email sent; invite goes out once paid"
		/>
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
			label="Pending (active)"
			value={data.invites.pending}
			icon="mark_email_unread"
			tone="var(--color-warning)"
			hint="Invite link still works; waiting for the owner"
		/>
		<StatTile
			label="Pending (inactive)"
			value={data.invites.expired}
			icon="schedule"
			tone={data.invites.expired ? 'var(--color-danger)' : 'var(--color-ink-mute)'}
			hint="Invite link expired; resend it"
		/>
	</section>

	<div class="grid gap-6 xl:grid-cols-[minmax(0,1fr)_26rem]">
		<section class="min-w-0 space-y-3">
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

		<section class="space-y-3">
			<div class="flex items-end justify-between gap-4">
				<div>
					<h2 class="section-title">Recent activity</h2>
					<p class="section-sub">The last few things that happened.</p>
				</div>
				{#if data.activity.length}
					<a href="/activity" class="link-underline text-xs font-semibold text-brand-strong">
						View all
					</a>
				{/if}
			</div>
			{#if data.activity.length}
				<div class="card overflow-hidden">
					<ActivityList entries={data.activity} now={data.now} />
				</div>
			{:else}
				<EmptyState icon="history" title="No activity yet">
					Onboarding, invites and sign-ins show up here.
				</EmptyState>
			{/if}
		</section>
	</div>
</div>
