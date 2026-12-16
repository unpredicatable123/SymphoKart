<script lang="ts">
	import Button from '$lib/components/Button.svelte';
	import Icon from '$lib/components/Icon.svelte';
	import { formatRupees } from '$lib/format';

	let { data } = $props();
	const i = $derived(data.invite);
</script>

<svelte:head>
	<title>{formatRupees(i.amountPaise)} off your first order · {data.store.name}</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<div
	class="mx-auto flex max-w-2xl flex-col items-center px-4 pt-16 pb-8 text-center sm:px-8 sm:pt-24"
>
	<span class="grid size-16 place-items-center rounded-full bg-brand-soft text-brand-ink">
		<Icon name="redeem" size={30} />
	</span>
	{#if data.own}
		<h1 class="mt-6 text-3xl text-ink sm:text-5xl">This is your own invite</h1>
		<p class="mt-4 max-w-md text-ink-soft">
			Send this link to a friend. They get {formatRupees(i.amountPaise)} off their first order.
		</p>
		<div class="mt-8"><Button href="/account/refer" size="lg">Share it</Button></div>
	{:else}
		<p class="mt-6 text-sm text-ink-mute">{i.name} invited you to {data.store.name}</p>
		<h1 class="mt-2 text-4xl text-ink sm:text-6xl">
			{formatRupees(i.amountPaise)} off your first order
		</h1>
		<p class="mt-5 max-w-md leading-relaxed text-ink-soft">
			It comes off in your cart by itself, on an order of {formatRupees(i.minSubtotalPaise)} or more.
			If you need it later, the code is
			<span class="font-mono font-semibold text-ink">{i.code}</span>.
		</p>
		<div class="mt-8"><Button href="/products" size="lg">Start shopping</Button></div>
	{/if}
</div>
