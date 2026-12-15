<script lang="ts">
	import { enhance } from '$app/forms';
	import Button from '$lib/components/Button.svelte';
	import SubscriptionInvoice from '$lib/components/billing/SubscriptionInvoice.svelte';
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import { formatDateTime } from '$lib/format';

	let { data, form } = $props();

	// The list's download button opens this page with ?download=1.
	onMount(() => {
		if (page.url.searchParams.has('download')) window.print();
	});

	let sending = $state(false);
	let copied = $state(false);

	async function copyLink() {
		await navigator.clipboard.writeText(data.merchantUrl);
		copied = true;
		setTimeout(() => (copied = false), 1800);
	}
</script>

<svelte:head>
	<title>Invoice {data.invoice.number} · Sympho Admin</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<!-- Outside the console frame, so it prints as just the invoice. -->
<div class="min-h-dvh bg-canvas px-4 py-8 print:bg-white print:p-0">
	<div
		class="mx-auto mb-4 flex max-w-4xl flex-wrap items-center justify-between gap-3 print:hidden"
	>
		<Button href="/billing/subscriptions" variant="ghost" icon="arrow_back">Subscriptions</Button>
		<div class="flex flex-wrap items-center gap-2">
			<Button
				variant="secondary"
				icon={copied ? 'check' : 'link'}
				onclick={copyLink}
				title="The link the merchant uses to open this invoice"
			>
				{copied ? 'Copied' : 'Copy merchant link'}
			</Button>
			<form
				method="POST"
				action="?/resend"
				use:enhance={() => {
					sending = true;
					return async ({ update }) => {
						await update();
						sending = false;
					};
				}}
			>
				<Button type="submit" variant="secondary" icon="forward_to_inbox" loading={sending}>
					{data.invoice.emailedAt ? 'Resend email' : 'Send email'}
				</Button>
			</form>
			<Button onclick={() => window.print()} icon="download">Download PDF</Button>
		</div>
	</div>

	<p class="mx-auto mb-4 max-w-4xl text-xs text-ink-mute print:hidden" role="status">
		{#if form?.message}
			<span class={form.ok ? 'text-brand-strong' : 'text-danger-strong'}>{form.message}</span>
		{:else if data.invoice.emailedAt}
			Last emailed to {data.invoice.buyer.email} on {formatDateTime(data.invoice.emailedAt)}.
		{:else}
			Not emailed yet.
		{/if}
		<a href="/stores/{data.invoice.storeId}" class="ml-1 underline">Open store</a>
	</p>

	<SubscriptionInvoice invoice={data.invoice} />
</div>
