<script lang="ts">
	import { page } from '$app/state';
	import Icon from '$lib/components/Icon.svelte';
	import Logo from '$lib/components/Logo.svelte';
	import Badge from '$lib/components/Badge.svelte';
	import { formatINR } from '$lib/format';
	import { percentText } from '$lib/plans';

	let { data } = $props();
	/** Straight from the signup form: say the store is saved, and whether the email went out. */
	const fromSignup = $derived(page.url.searchParams.get('new'));
	const justSignedUp = $derived(fromSignup !== null);
	const emailed = $derived(fromSignup !== 'failed');
	let copied = $state<string | null>(null);
	const copyRows = $derived<[string, string][]>([
		['UPI ID', data.upiId],
		['Reference', data.reference]
	]);

	async function copy(label: string, value: string) {
		await navigator.clipboard.writeText(value);
		copied = label;
		setTimeout(() => (copied = null), 1800);
	}
</script>

<svelte:head>
	<title>Pay for {data.storeName} · SymphoKart</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<main id="main-content" class="mx-auto flex min-h-dvh max-w-md flex-col gap-6 px-5 py-6">
	<Logo height={32} />

	{#if justSignedUp && !data.paid}
		<div
			class="flex gap-3 rounded-2xl border border-brand/25 bg-brand-soft p-4 text-ui text-brand-ink"
		>
			<Icon name="check_circle" size={20} filled class="shrink-0 text-brand-strong" />
			<p>
				<strong class="font-semibold">Your store’s name and address are saved.</strong>
				{emailed
					? 'Pay now, or later from the link we just emailed you.'
					: 'We could not email you this page, so keep its link until you have paid.'}
			</p>
		</div>
	{/if}

	<div class="reveal">
		<p class="text-[13px] font-medium text-brand-strong">Subscription payment</p>
		<h1
			class="mt-1 text-[clamp(1.75rem,8vw,2.3rem)] leading-tight font-semibold tracking-[-0.03em] text-ink"
		>
			{data.storeName}
		</h1>
		<p class="mt-2 text-sm leading-relaxed text-ink-mute">
			{data.paid
				? 'This payment is confirmed. Check your email for the link to set up your store.'
				: 'Scan the code with any UPI app. The amount and reference are already filled in.'}
		</p>
	</div>

	{#if data.paid}
		<div class="card flex items-center gap-3 p-5">
			<Icon name="check_circle" size={28} class="text-brand-strong" filled />
			<div>
				<Badge tone="success">Paid</Badge>
				<p class="mt-1 text-ui text-ink-soft">{data.planLabel} · {formatINR(data.totalPaise)}</p>
			</div>
		</div>
	{:else}
		<section class="card space-y-5 p-6">
			<!-- QR plate stays white so phones can read it (design.md §2.1). -->
			<div class="mx-auto size-56 rounded-xl border border-line bg-paper p-3">
				<!-- eslint-disable-next-line svelte/no-at-html-tags -- SVG generated on our server -->
				{@html data.qrSvg}
			</div>

			<a
				href={data.upiUri}
				class="flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-brand text-base font-semibold text-white hover:bg-brand-mid sm:hidden"
			>
				<Icon name="account_balance_wallet" size={20} /> Pay with a UPI app
			</a>

			<dl class="divide-y divide-line rounded-xl border border-line text-ui">
				<div class="flex justify-between gap-4 px-4 py-2.5">
					<dt class="text-ink-mute">Plan</dt>
					<dd class="text-ink">{data.planLabel}</dd>
				</div>
				{#if data.discountPaise}
					<div class="flex justify-between gap-4 px-4 py-2.5">
						<dt class="text-ink-mute">Price</dt>
						<dd class="text-ink tabular-nums">
							{formatINR(data.pricePaise + data.discountPaise)}
						</dd>
					</div>
					<div class="flex justify-between gap-4 px-4 py-2.5">
						<dt class="text-ink-mute">Discount</dt>
						<dd class="text-brand-ink tabular-nums">- {formatINR(data.discountPaise)}</dd>
					</div>
				{/if}
				<div class="flex justify-between gap-4 px-4 py-2.5">
					<dt class="text-ink-mute">{data.discountPaise ? 'Price after discount' : 'Price'}</dt>
					<dd class="text-ink tabular-nums">{formatINR(data.pricePaise)}</dd>
				</div>
				<div class="flex justify-between gap-4 px-4 py-2.5">
					<dt class="text-ink-mute">GST ({percentText(data.gstRateBp)}%)</dt>
					<dd class="text-ink tabular-nums">{formatINR(data.gstPaise)}</dd>
				</div>
				<div class="flex justify-between gap-4 bg-surface-2 px-4 py-3">
					<dt class="font-semibold text-ink">Total to pay</dt>
					<dd class="font-semibold text-ink tabular-nums">{formatINR(data.totalPaise)}</dd>
				</div>
			</dl>

			<dl class="space-y-2 text-ui">
				{#each copyRows as [label, value] (label)}
					<div class="flex items-center justify-between gap-3">
						<dt class="text-ink-mute">{label}</dt>
						<dd class="flex items-center gap-2">
							<span class="font-mono text-ink">{value}</span>
							<button
								type="button"
								class="grid size-8 place-items-center rounded-lg text-ink-mute hover:bg-surface-2 hover:text-ink"
								aria-label="Copy {label}"
								title="Copy {label}"
								onclick={() => copy(label, value)}
							>
								<Icon name={copied === label ? 'check' : 'content_copy'} size={16} />
							</button>
						</dd>
					</div>
				{/each}
				<div class="flex items-center justify-between gap-3">
					<dt class="text-ink-mute">Pay to</dt>
					<dd class="text-ink">{data.payeeName}</dd>
				</div>
			</dl>
		</section>

		<p class="flex gap-2 text-xs leading-relaxed text-ink-mute">
			<Icon name="info" size={16} class="mt-px shrink-0" />
			Pay exactly {formatINR(data.totalPaise)} and keep the reference in the payment note. We email your
			store setup link once the payment is confirmed, usually the same working day.
		</p>
	{/if}

	<p class="mt-auto flex items-center gap-1.5 text-xs text-ink-mute">
		<Icon name="shield" size={14} /> Payments go to SymphoKart's own bank account by UPI.
	</p>
</main>

<style>
	div :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}
</style>
