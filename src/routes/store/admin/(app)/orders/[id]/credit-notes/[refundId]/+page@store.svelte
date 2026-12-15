<script lang="ts">
	import { page } from '$app/state';
	import Button from '$lib/components/Button.svelte';
	import CreditNote from '$lib/components/storefront/CreditNote.svelte';

	let { data } = $props();
</script>

<svelte:head>
	<title>Credit note {data.refund.creditNoteNumber} · {data.store.name}</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<div class="min-h-dvh bg-canvas px-4 py-8 print:bg-white print:p-0">
	<div class="mx-auto mb-4 flex max-w-4xl items-center justify-between gap-3 print:hidden">
		<Button
			href="/admin/orders/{page.params.id}"
			variant="ghost"
			icon="arrow_back"
			data-sveltekit-reload
		>
			Back to order
		</Button>
		<Button onclick={() => window.print()} icon="print">Print or save as PDF</Button>
	</div>
	<CreditNote order={data.order} refund={data.refund} items={data.items} />
</div>
