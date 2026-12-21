<script lang="ts">
	import { page } from '$app/state';
	import Alert from '$lib/components/Alert.svelte';
	import Notify from '$lib/components/Notify.svelte';
	import Badge from '$lib/components/Badge.svelte';
	import ActionLink from '$lib/components/merchant/ActionLink.svelte';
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
	const notice = $derived.by(() => {
		if (!form) return null;
		if ('saved' in form) return 'Changes saved.';
		if ('imageUpdated' in form) return 'Photos updated.';
		return null;
	});
	const featuredError = $derived(
		form && 'featuredError' in form
			? String(form.featuredError)
			: page.url.searchParams.get('featured') === 'full'
				? 'Saved, but Featured products is full, so this one was not added. Untick another product first.'
				: null
	);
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
			{#each data.links as link (link.rel)}
				<ActionLink {link} size="md" title="{link.label} “{data.product.name}”" />
			{/each}
		</div>
	</header>

	<Notify param="saved" value="new" message="Product added." />
	<Notify on={form} message={notice} />
	{#if featuredError}<Alert tone="warning">{featuredError}</Alert>{/if}
	{#if page.url.searchParams.get('photos')}
		<Alert tone="warning">
			Saved, but {page.url.searchParams.get('photos') === '1'
				? 'a photo'
				: `${page.url.searchParams.get('photos')} photos`} could not be uploaded. Add {page.url.searchParams.get(
				'photos'
			) === '1'
				? 'it'
				: 'them'} again below.
		</Alert>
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
			ai={data.ai}
			storeName={data.store.name}
			productId={data.product.id}
			hasPhoto={data.images.length > 0}
			hsn={data.hsn}
			featured={data.featured}
		/>
	{/key}
</div>
