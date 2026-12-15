<script lang="ts">
	import { enhance } from '$app/forms';
	import Alert from '$lib/components/Alert.svelte';
	import Button from '$lib/components/Button.svelte';
	import PageHeader from '$lib/components/PageHeader.svelte';
	import { formatNumber } from '$lib/format';
	import OfferForm from '../OfferForm.svelte';

	let { data, form } = $props();
	let deleting = $state(false);
	let confirming = $state(false);
	const o = $derived(data.offer);
</script>

<svelte:head><title>{o.name} · Offers · {data.store.name}</title></svelte:head>

<div class="mx-auto max-w-3xl space-y-6">
	<a href="/admin/offers" class="text-ui text-ink-mute hover:text-ink">← Offers</a>
	<PageHeader
		title={o.name}
		description="Used on {formatNumber(o.used)} paid {o.used === 1
			? 'order'
			: 'orders'}. Changes apply to carts from now on; placed orders keep their discount."
	/>
	{#key o.id}
		<OfferForm
			action="?/save"
			initial={data.initial}
			errors={form && 'errors' in form ? form.errors : undefined}
			pickables={data.pickables}
			submitLabel="Save offer"
		/>
	{/key}

	<section class="card space-y-3 p-5 sm:p-6">
		<h2 class="section-title">Delete offer</h2>
		{#if form && 'deleteError' in form}<Alert tone="danger">{form.deleteError}</Alert>{/if}
		<p class="text-ui text-ink-mute">
			An offer that orders have used can't be deleted, so their invoices stay complete. Switch it
			off instead.
		</p>
		{#if confirming}
			<form
				method="POST"
				action="?/delete"
				class="flex flex-wrap items-center gap-2"
				use:enhance={() => {
					deleting = true;
					return async ({ update }) => {
						await update();
						deleting = false;
						confirming = false;
					};
				}}
			>
				<span class="text-ui text-ink">Delete “{o.name}” for good?</span>
				<Button type="submit" variant="destructive" size="sm" loading={deleting}>Delete</Button>
				<Button type="button" variant="ghost" size="sm" onclick={() => (confirming = false)}>
					Keep it
				</Button>
			</form>
		{:else}
			<Button
				type="button"
				variant="secondary"
				size="sm"
				icon="delete"
				onclick={() => (confirming = true)}
			>
				Delete offer
			</Button>
		{/if}
	</section>
</div>
