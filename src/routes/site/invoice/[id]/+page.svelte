<script lang="ts">
	import Button from '$lib/components/Button.svelte';
	import Logo from '$lib/components/Logo.svelte';
	import SubscriptionInvoice from '$lib/components/billing/SubscriptionInvoice.svelte';

	let { data } = $props();
</script>

<svelte:head>
	<title>Invoice {data.invoice.number} · SymphoKart</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<main id="main-content" class="min-h-dvh bg-paper px-4 py-8 print:bg-white print:p-0">
	<div
		class="mx-auto mb-4 flex max-w-4xl flex-wrap items-center justify-between gap-3 print:hidden"
	>
		<Logo height={28} />
		<Button onclick={() => window.print()} icon="download">Download PDF</Button>
	</div>
	<SubscriptionInvoice invoice={data.invoice} />
	<p class="mx-auto mt-4 max-w-4xl text-xs text-ink-mute print:hidden">
		“Download PDF” opens your browser’s print window: choose “Save as PDF” as the printer.
	</p>
</main>
