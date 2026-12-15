<script lang="ts">
	import { enhance } from '$app/forms';
	import Alert from '$lib/components/Alert.svelte';
	import Badge from '$lib/components/Badge.svelte';
	import Button from '$lib/components/Button.svelte';
	import EmptyState from '$lib/components/EmptyState.svelte';
	import TextField from '$lib/components/TextField.svelte';
	import { formatDate, formatINR } from '$lib/format';

	let { data, form } = $props();
	const STATUS = {
		paid: { label: 'Paid', tone: 'success' },
		pending: { label: 'Awaiting payment', tone: 'warning' },
		cancelled: { label: 'Cancelled', tone: 'neutral' }
	} as const;
</script>

<svelte:head><title>Your account · {data.store.name}</title></svelte:head>

<div class="mx-auto max-w-4xl px-4 pt-8 sm:px-8">
	<div class="flex flex-wrap items-end justify-between gap-4">
		<div>
			<h1 class="text-2xl font-semibold tracking-[-0.025em] text-ink">
				Hello, {data.me.name.split(' ')[0]}
			</h1>
			<p class="mt-1 text-sm text-ink-mute">{data.me.email}</p>
		</div>
		<form method="POST" action="/account/logout">
			<Button type="submit" variant="secondary" icon="logout">Sign out</Button>
		</form>
	</div>

	<section class="mt-8">
		<h2 class="mb-3 font-semibold text-ink">Your orders</h2>
		{#if data.orders.length}
			<ul class="divide-y divide-line rounded-2xl border border-line bg-surface shadow-sm">
				{#each data.orders as o (o.id)}
					<li>
						<a
							href="/orders/{o.id}"
							class="flex flex-wrap items-center justify-between gap-3 p-4 hover:bg-surface-2"
						>
							<div>
								<p class="font-medium text-ink">Order #{o.number}</p>
								<p class="text-xs text-ink-mute">
									{formatDate(o.createdAt)} · {o.itemCount} item{o.itemCount === 1 ? '' : 's'}
								</p>
							</div>
							<div class="flex items-center gap-3">
								<Badge tone={STATUS[o.status].tone}>{STATUS[o.status].label}</Badge>
								<span class="text-sm font-semibold text-ink tabular-nums">
									{formatINR(o.totalPaise)}
								</span>
							</div>
						</a>
					</li>
				{/each}
			</ul>
		{:else}
			<EmptyState icon="receipt_long" title="No orders yet">
				When you buy something, it shows up here with its invoice.
				{#snippet action()}<Button href="/products">Start shopping</Button>{/snippet}
			</EmptyState>
		{/if}
	</section>

	<section class="mt-10 rounded-2xl border border-line bg-surface p-5 shadow-sm sm:p-6">
		<h2 class="font-semibold text-ink">Your details</h2>
		<form method="POST" action="?/profile" use:enhance class="mt-4 grid max-w-lg gap-4">
			{#if form?.error}<Alert tone="danger">{form.error}</Alert>{/if}
			{#if form?.saved}<Alert tone="success">Saved.</Alert>{/if}
			<TextField label="Name" name="name" autocomplete="name" required value={data.me.name} />
			<TextField
				label="Mobile number"
				name="phone"
				type="tel"
				autocomplete="tel-national"
				value={data.me.phone ?? ''}
			/>
			<div><Button type="submit">Save</Button></div>
		</form>
	</section>
</div>
