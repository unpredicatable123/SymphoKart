<script lang="ts">
	import { enhance } from '$app/forms';
	import { page } from '$app/state';
	import Alert from '$lib/components/Alert.svelte';
	import Badge from '$lib/components/Badge.svelte';
	import Button from '$lib/components/Button.svelte';
	import { formatDateTime } from '$lib/format';
	import ProductForm from '../ProductForm.svelte';
	import ProductImages from '../ProductImages.svelte';

	let { data, form } = $props();

	const STATUS = {
		active: { label: 'Active', tone: 'success' },
		draft: { label: 'Draft', tone: 'neutral' },
		archived: { label: 'Archived', tone: 'warning' }
	} as const;
	const s = $derived(STATUS[data.product.status]);
	const justCreated = $derived(page.url.searchParams.get('saved') === 'new');
</script>

<svelte:head><title>{data.product.name} · {data.store.name}</title></svelte:head>

<div class="mx-auto max-w-6xl space-y-6">
	<a href="/admin/products" class="link-underline text-xs text-ink-mute">← Products</a>
	<header class="flex flex-wrap items-end justify-between gap-4">
		<div class="min-w-0">
			<div class="flex flex-wrap items-center gap-2.5">
				<h1 class="text-2xl font-semibold tracking-tight text-ink">{data.product.name}</h1>
				<Badge tone={s.tone}>{s.label}</Badge>
			</div>
			<p class="mt-1 text-sm text-ink-mute">
				Last changed {formatDateTime(data.product.updatedAt)}
			</p>
		</div>
		<div class="flex flex-wrap gap-2">
			{#if data.product.status !== 'active'}
				<form method="POST" action="?/status" use:enhance>
					<input type="hidden" name="status" value="active" />
					<Button type="submit" variant="secondary" icon="visibility">Make active</Button>
				</form>
			{/if}
			{#if data.product.status !== 'archived'}
				<form method="POST" action="?/status" use:enhance>
					<input type="hidden" name="status" value="archived" />
					<Button type="submit" variant="secondary" icon="archive">Archive</Button>
				</form>
			{/if}
			<form method="POST" action="?/delete" use:enhance>
				<Button
					type="submit"
					variant="destructive"
					icon="delete"
					onclick={(e: MouseEvent) => {
						if (
							!confirm(
								`Delete “${data.product.name}” and all its variants? This cannot be undone. Archive it instead to keep it for your records.`
							)
						)
							e.preventDefault();
					}}
				>
					Delete
				</Button>
			</form>
		</div>
	</header>

	{#if form && 'saved' in form}
		<Alert tone="success">Changes saved.</Alert>
	{:else if justCreated && !form}
		<Alert tone="success">Product added.</Alert>
	{:else if form && 'statusChanged' in form}
		<Alert tone="success">Status changed to {String(form.statusChanged)}.</Alert>
	{/if}

	<ProductImages
		images={data.images}
		max={data.maxImages}
		available={data.storage !== 'off'}
		serverError={form && 'imageError' in form ? String(form.imageError) : null}
	/>

	{#key data.product.updatedAt}
		<ProductForm
			isNew={false}
			initial={form && 'values' in form && form.values ? form.values : data.draft}
			errors={form && 'errors' in form ? form.errors : {}}
			categories={data.categories}
			pricesIncludeGst={data.pricesIncludeGst}
		/>
	{/key}
</div>
