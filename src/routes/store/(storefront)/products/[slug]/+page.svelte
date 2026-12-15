<script lang="ts">
	import { enhance } from '$app/forms';
	import Alert from '$lib/components/Alert.svelte';
	import Button from '$lib/components/Button.svelte';
	import Icon from '$lib/components/Icon.svelte';
	import Stars from '$lib/components/storefront/Stars.svelte';
	import { formatDate, formatINR } from '$lib/format';
	import { formatGstRate } from '$lib/tenant/gst';

	let { data, form } = $props();
	const p = $derived(data.product);

	// One chosen value per option. Starts at the first variant that can be bought.
	let chosen = $state<string[]>([]);
	$effect.pre(() => {
		if (chosen.length !== p.options.length) {
			const first = data.variants.find((v) => v.available) ?? data.variants[0];
			chosen = first ? [...first.optionValues] : [];
		}
	});

	const variant = $derived(
		data.variants.find((v) => v.optionValues.every((val, i) => val === chosen[i])) ?? null
	);
	let imageIndex = $state(0);
	let quantity = $state(1);
	$effect.pre(() => {
		if (quantity < p.moq) quantity = p.moq;
	});
	let submitting = $state(false);

	/** Can this value be bought, given the other options already chosen? */
	function possible(optionIndex: number, value: string) {
		return data.variants.some(
			(v) =>
				v.available &&
				v.optionValues[optionIndex] === value &&
				v.optionValues.every((val, i) => i === optionIndex || val === chosen[i])
		);
	}

	function choose(optionIndex: number, value: string) {
		const next = [...chosen];
		next[optionIndex] = value;
		// If that combination does not exist, jump to the nearest one that does.
		if (!data.variants.some((v) => v.optionValues.every((val, i) => val === next[i]))) {
			const fallback = data.variants.find((v) => v.optionValues[optionIndex] === value);
			if (fallback) {
				chosen = [...fallback.optionValues];
				return;
			}
		}
		chosen = next;
	}

	const taxNote = $derived(
		!data.settings.gstRegistered
			? ''
			: data.settings.pricesIncludeGst
				? 'Inclusive of all taxes'
				: `Plus ${formatGstRate(p.gstRateBp)} GST`
	);
	const off = $derived(
		variant?.mrpPaise && variant.mrpPaise > variant.pricePaise
			? Math.round(((variant.mrpPaise - variant.pricePaise) / variant.mrpPaise) * 100)
			: 0
	);
	const maxQ = $derived(variant?.maxQuantity ?? 999);
</script>

<svelte:head>
	<title>{p.name} · {data.store.name}</title>
	<meta name="description" content={p.description.slice(0, 160)} />
</svelte:head>

<div class="mx-auto max-w-6xl px-4 pt-6 sm:px-8">
	<nav class="mb-5 flex items-center gap-1.5 text-sm text-ink-mute" aria-label="Breadcrumb">
		<a href="/" class="hover:text-ink">Home</a>
		<Icon name="chevron_right" size={16} />
		{#if p.categorySlug}
			<a href="/products?category={p.categorySlug}" class="hover:text-ink">{p.categoryName}</a>
		{:else}
			<a href="/products" class="hover:text-ink">Products</a>
		{/if}
	</nav>

	<div class="grid gap-8 lg:grid-cols-2 lg:gap-12">
		<!-- Photos -->
		<div class="space-y-3">
			<div
				class="overflow-hidden rounded-2xl border border-line bg-surface-2 {data.theme
					.imageRatio === 'portrait'
					? 'aspect-[4/5]'
					: 'aspect-square'}"
			>
				{#if data.images.length}
					<img
						src={data.images[imageIndex]?.url}
						alt={data.images[imageIndex]?.alt || p.name}
						class="size-full object-cover"
					/>
				{:else}
					<div class="grid size-full place-items-center text-ink-faint">
						<Icon name="image" size={48} />
					</div>
				{/if}
			</div>
			{#if data.images.length > 1}
				<div class="flex gap-2 overflow-x-auto">
					{#each data.images as img, i (img.id)}
						<button
							type="button"
							class="size-16 shrink-0 overflow-hidden rounded-xl border-2 {i === imageIndex
								? 'border-brand'
								: 'border-transparent opacity-80 hover:opacity-100'}"
							onclick={() => (imageIndex = i)}
							aria-label="Show photo {i + 1}"
							aria-pressed={i === imageIndex}
						>
							<img src={img.url} alt="" class="size-full object-cover" />
						</button>
					{/each}
				</div>
			{/if}
		</div>

		<!-- Details -->
		<div>
			<h1
				class="text-[clamp(1.5rem,3vw,2rem)] leading-tight font-semibold tracking-[-0.025em] text-ink"
			>
				{p.name}
			</h1>
			{#if data.rating.count}
				<a
					href="#reviews"
					class="mt-2 inline-flex items-center gap-2 text-sm text-ink-soft hover:text-ink"
				>
					<Stars rating={data.rating.average} />
					<span class="font-medium text-ink tabular-nums">{data.rating.average.toFixed(1)}</span>
					<span class="text-ink-mute">
						({data.rating.count} review{data.rating.count === 1 ? '' : 's'})
					</span>
				</a>
			{/if}

			<div class="mt-3 flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
				{#if variant}
					<span class="text-2xl font-semibold text-ink tabular-nums">
						{formatINR(variant.pricePaise)}
					</span>
					{#if off > 0 && variant.mrpPaise}
						<s class="text-sm text-ink-mute tabular-nums">MRP {formatINR(variant.mrpPaise)}</s>
						<span
							class="rounded-full bg-brand-soft px-2 py-0.5 text-xs font-semibold text-brand-ink"
						>
							{off}% off
						</span>
					{/if}
				{/if}
			</div>
			{#if taxNote}<p class="mt-1 text-xs text-ink-mute">{taxNote}</p>{/if}

			<form
				method="POST"
				action="?/add"
				class="mt-6 space-y-5"
				use:enhance={() => {
					submitting = true;
					return async ({ update }) => {
						await update({ reset: false });
						submitting = false;
					};
				}}
			>
				{#each p.options as option, oi (option.name)}
					<fieldset>
						<legend class="mb-2 text-sm font-medium text-ink-soft">
							{option.name}: <span class="text-ink">{chosen[oi]}</span>
						</legend>
						<div class="flex flex-wrap gap-2">
							{#each option.values as value (value)}
								{@const can = possible(oi, value)}
								<button
									type="button"
									class="interactive min-h-11 min-w-11 rounded-xl border px-3.5 text-sm font-medium {chosen[
										oi
									] === value
										? 'border-brand bg-brand-soft text-brand-ink'
										: 'border-line-2 bg-surface text-ink hover:border-ink-faint'} {can
										? ''
										: 'text-ink-faint line-through'}"
									aria-pressed={chosen[oi] === value}
									onclick={() => choose(oi, value)}
								>
									{value}
								</button>
							{/each}
						</div>
					</fieldset>
				{/each}

				<input type="hidden" name="variantId" value={variant?.id ?? ''} />

				<div>
					<label for="quantity" class="mb-2 block text-sm font-medium text-ink-soft">
						Quantity
					</label>
					<div class="flex h-11 w-36 items-center rounded-xl border border-line-2 bg-surface">
						<button
							type="button"
							class="grid h-full w-11 place-items-center text-ink-soft hover:text-ink disabled:opacity-40"
							aria-label="Fewer"
							disabled={quantity <= p.moq}
							onclick={() => (quantity = Math.max(p.moq, quantity - 1))}
						>
							<Icon name="remove" />
						</button>
						<input
							id="quantity"
							name="quantity"
							type="number"
							inputmode="numeric"
							min={p.moq}
							max={maxQ}
							bind:value={quantity}
							class="h-full w-full min-w-0 border-0 bg-transparent p-0 text-center text-sm text-ink tabular-nums focus:ring-0"
						/>
						<button
							type="button"
							class="grid h-full w-11 place-items-center text-ink-soft hover:text-ink disabled:opacity-40"
							aria-label="More"
							disabled={quantity >= maxQ}
							onclick={() => (quantity = Math.min(maxQ, quantity + 1))}
						>
							<Icon name="add" />
						</button>
					</div>
					{#if p.moq > 1}
						<p class="mt-1.5 text-xs text-ink-mute">Minimum order: {p.moq}</p>
					{/if}
				</div>

				{#if form?.error}
					<Alert tone="danger">{form.error}</Alert>
				{:else if form?.added}
					<Alert tone="success">
						Added to your cart. <a href="/cart" class="font-semibold underline underline-offset-2">
							View cart
						</a>
					</Alert>
				{/if}

				{#if !variant}
					<p class="text-sm text-ink-mute">This combination is not available.</p>
				{:else if !variant.available}
					<p class="flex items-center gap-1.5 text-sm font-medium text-danger-strong">
						<Icon name="block" size={18} /> Out of stock
					</p>
				{:else}
					{#if variant.maxQuantity != null && variant.maxQuantity <= 5}
						<p class="text-sm font-medium text-warn-ink">Only {variant.maxQuantity} left</p>
					{/if}
					<div class="flex flex-col gap-2 sm:flex-row">
						<Button type="submit" size="lg" block icon="shopping_bag" loading={submitting}>
							Add to cart
						</Button>
						<Button type="submit" name="buyNow" value="1" variant="secondary" size="lg" block>
							Buy now
						</Button>
					</div>
				{/if}
			</form>

			{#if p.description}
				<div class="mt-8 border-t border-line pt-6">
					<h2 class="text-sm font-semibold text-ink">About this product</h2>
					<p class="mt-2 text-sm leading-relaxed whitespace-pre-line text-ink-soft">
						{p.description}
					</p>
				</div>
			{/if}
			<ul class="mt-6 space-y-2 border-t border-line pt-6 text-sm text-ink-mute">
				<li class="flex items-center gap-2">
					<Icon name="lock" size={18} /> Secure payment with UPI, cards and netbanking
				</li>
				<li class="flex items-center gap-2">
					<Icon name="receipt_long" size={18} />
					{data.settings.gstRegistered ? 'GST invoice' : 'Invoice'} with every order
				</li>
			</ul>
		</div>
	</div>

	<section id="reviews" class="mt-12 scroll-mt-24 border-t border-line pt-8">
		<h2 class="text-lg font-semibold tracking-[-0.015em] text-ink">Customer reviews</h2>
		{#if data.rating.count}
			<div class="mt-5 grid gap-8 md:grid-cols-[16rem_1fr]">
				<div>
					<div class="flex items-center gap-3">
						<span class="text-4xl font-semibold text-ink tabular-nums">
							{data.rating.average.toFixed(1)}
						</span>
						<div>
							<Stars rating={data.rating.average} size={18} />
							<p class="text-xs text-ink-mute">
								{data.rating.count} review{data.rating.count === 1 ? '' : 's'}
							</p>
						</div>
					</div>
					<ul class="mt-4 space-y-1.5">
						{#each [5, 4, 3, 2, 1] as n (n)}
							{@const c = data.rating.stars[n - 1] ?? 0}
							<li class="flex items-center gap-2 text-xs text-ink-mute">
								<span class="w-8 tabular-nums">{n} ★</span>
								<span class="h-2 flex-1 overflow-hidden rounded-full bg-surface-2">
									<span
										class="block h-full rounded-full bg-warning"
										style="width: {(c / data.rating.count) * 100}%"
									></span>
								</span>
								<span class="w-6 text-right tabular-nums">{c}</span>
							</li>
						{/each}
					</ul>
					<p class="mt-4 text-xs text-ink-mute">
						Only customers who bought and received this product can review it.
					</p>
				</div>
				<div>
					<ul class="divide-y divide-line">
						{#each data.reviews as r (r.id)}
							<li class="py-5 first:pt-0">
								<div class="flex flex-wrap items-center gap-x-3 gap-y-1">
									<Stars rating={r.rating} size={15} />
									{#if r.title}<p class="font-semibold text-ink">{r.title}</p>{/if}
								</div>
								<p class="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-ink-mute">
									<span class="font-medium text-ink-soft">{r.authorName}</span>
									<span class="inline-flex items-center gap-0.5 text-brand-strong">
										<Icon name="verified" size={14} filled /> Verified buyer
									</span>
									<span>· {formatDate(r.createdAt)}{r.edited ? ' · edited' : ''}</span>
								</p>
								{#if r.body}
									<p class="mt-2 text-sm leading-relaxed whitespace-pre-line text-ink-soft">
										{r.body}
									</p>
								{/if}
								{#if r.reply}
									<div class="mt-3 rounded-xl bg-surface-2 px-4 py-3 text-sm">
										<p class="text-xs font-semibold text-ink">Reply from {data.store.name}</p>
										<p class="mt-1 whitespace-pre-line text-ink-soft">{r.reply}</p>
									</div>
								{/if}
							</li>
						{/each}
					</ul>
					{#if data.reviewPage > 1 || data.reviews.length === data.reviewPageSize}
						<div class="mt-4 flex gap-2">
							{#if data.reviewPage > 1}
								<Button
									variant="secondary"
									size="sm"
									href="?reviews={data.reviewPage - 1}#reviews"
									data-sveltekit-noscroll
								>
									Newer reviews
								</Button>
							{/if}
							{#if data.reviewPage * data.reviewPageSize < data.rating.count}
								<Button
									variant="secondary"
									size="sm"
									href="?reviews={data.reviewPage + 1}#reviews"
									data-sveltekit-noscroll
								>
									Older reviews
								</Button>
							{/if}
						</div>
					{/if}
				</div>
			</div>
		{:else}
			<p class="mt-2 text-sm text-ink-mute">
				No reviews yet. Customers who buy this product can review it once it is delivered.
			</p>
		{/if}
	</section>
</div>
