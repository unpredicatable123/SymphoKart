<script lang="ts">
	import { enhance } from '$app/forms';
	import { fly, fade } from 'svelte/transition';
	import { cubicOut } from 'svelte/easing';
	import Alert from '$lib/components/Alert.svelte';
	import Button from '$lib/components/Button.svelte';
	import Icon from '$lib/components/Icon.svelte';
	import Photo from '$lib/components/storefront/Photo.svelte';
	import Stars from '$lib/components/storefront/Stars.svelte';
	import SectionHeading from '$lib/components/storefront/themes/SectionHeading.svelte';
	import ProductGrid from '$lib/components/storefront/ProductGrid.svelte';
	import { formatDate, formatINR } from '$lib/format';
	import { formatGstRate } from '$lib/tenant/gst';
	import { reveal } from '$lib/storefront/motion';
	import { absolute, jsonLdScript, metaText, productJsonLd } from '$lib/storefront/seo';

	/**
	 * Product page: a swipeable gallery (hover to zoom on desktop), details that
	 * stay in view while the photos scroll, an accordion for the description,
	 * delivery and payment, reviews, and related products. Adding to the cart
	 * opens a small panel instead of leaving the page; on phones a bar with the
	 * price and the add button follows once the main button scrolls away.
	 */
	let { data, form } = $props();
	const p = $derived(data.product);
	// A primitive, so refreshed page data for the same product does not count as a change.
	const productId = $derived(data.product.id);
	const s = $derived(data.settings);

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
		!s.gstRegistered
			? ''
			: s.pricesIncludeGst
				? 'Inclusive of all taxes'
				: `Plus ${formatGstRate(p.gstRateBp)} GST`
	);
	const saving = $derived(
		variant?.mrpPaise && variant.mrpPaise > variant.pricePaise
			? variant.mrpPaise - variant.pricePaise
			: 0
	);
	const off = $derived(
		saving && variant?.mrpPaise ? Math.floor((saving / variant.mrpPaise) * 100) : 0
	);
	const maxQ = $derived(variant?.maxQuantity ?? 999);
	const ratio = $derived(data.theme.imageRatio === 'portrait' ? 'aspect-[4/5]' : 'aspect-square');

	// ---- Gallery -------------------------------------------------------------
	let imageIndex = $state(0);
	let track = $state<HTMLDivElement>();
	let zoom = $state<{ x: number; y: number } | null>(null);

	function go(i: number) {
		const n = data.images.length;
		if (!n || !track) return;
		imageIndex = (i + n) % n;
		track.scrollTo({ left: imageIndex * track.clientWidth, behavior: 'smooth' });
	}
	function onTrackScroll() {
		if (!track) return;
		imageIndex = Math.round(track.scrollLeft / Math.max(1, track.clientWidth));
	}
	function onZoomMove(e: PointerEvent) {
		if (e.pointerType !== 'mouse') return;
		const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
		zoom = {
			x: ((e.clientX - r.left) / r.width) * 100,
			y: ((e.clientY - r.top) / r.height) * 100
		};
	}
	// A new product (related products link here) starts at its first photo.
	$effect(() => {
		void productId;
		imageIndex = 0;
		track?.scrollTo({ left: 0 });
	});

	// ---- Added to cart panel ---------------------------------------------------
	type Added = { name: string; image: string | null; label: string; quantity: number };
	let added = $state<Added | null>(null);
	let addedTimer: ReturnType<typeof setTimeout> | undefined;
	function showAdded() {
		added = {
			name: p.name,
			image: data.images[0]?.url ?? null,
			label: chosen.join(' · '),
			quantity
		};
		clearTimeout(addedTimer);
		addedTimer = setTimeout(() => (added = null), 7000);
	}
	$effect(() => () => clearTimeout(addedTimer));

	// ---- Sticky bar on phones --------------------------------------------------
	let actions = $state<HTMLDivElement>();
	let showBar = $state(false);
	$effect(() => {
		if (!actions || typeof IntersectionObserver === 'undefined') return;
		const io = new IntersectionObserver(([e]) => {
			showBar = !!e && !e.isIntersecting && e.boundingClientRect.top < 0;
		});
		io.observe(actions);
		return () => io.disconnect();
	});

	// ---- Accordion -------------------------------------------------------------
	const deliveryText = $derived(
		s.shippingFeePaise === 0
			? 'Free delivery on every order.'
			: `Delivery is ${formatINR(s.shippingFeePaise)} per order${
					s.freeShippingOverPaise != null
						? `, free on orders over ${formatINR(s.freeShippingOverPaise)}`
						: ''
				}. You get the courier name and tracking link by email once it ships.`
	);
	const returnsText = $derived(
		s.returnWindowDays
			? `Ask for a return or exchange from your order page within ${s.returnWindowDays} days of delivery.`
			: 'This store does not take returns. If something is wrong with your order, contact the store.'
	);
	const panels = $derived(
		[
			p.description ? { id: 'about', title: 'Description', body: p.description } : null,
			{ id: 'delivery', title: 'Delivery and returns', body: `${deliveryText}\n\n${returnsText}` },
			{
				id: 'payment',
				title: 'Payment and invoice',
				body: `Pay securely with UPI, cards, netbanking or wallets. Your payment goes straight to ${data.store.name}.\n\n${
					s.gstRegistered
						? 'A GST tax invoice comes with every order.'
						: 'An invoice comes with every order.'
				}`
			}
		].filter((x) => x !== null)
	);
	let open = $state<string | null>(null);
	$effect.pre(() => {
		if (open === null) open = panels[0]?.id ?? null;
	});

	// ---- Search engines and link previews ---------------------------------------
	const seo = $derived({
		title: p.seoTitle || `${p.name} · ${data.store.name}`,
		description: p.seoDescription || metaText(p.description),
		url: absolute(data.siteBase, `/products/${p.slug}`),
		image: data.images[0] ? absolute(data.siteBase, data.images[0].url) : null,
		jsonLd: jsonLdScript(
			productJsonLd({
				base: data.siteBase,
				storeName: data.store.name,
				name: p.name,
				description: p.description,
				slug: p.slug,
				images: data.images.map((i) => i.url),
				category:
					p.categoryName && p.categorySlug ? { name: p.categoryName, slug: p.categorySlug } : null,
				variants: data.variants,
				// Sellers without GST charge none, so their price is also the full price.
				taxIncluded: !s.gstRegistered || s.pricesIncludeGst,
				rating: data.rating.average
					? { average: data.rating.average, count: data.rating.count }
					: null
			})
		)
	});

	// ---- Share -----------------------------------------------------------------
	let copied = $state(false);
	async function share() {
		const url = location.href.split('?')[0]!;
		try {
			if (navigator.share) {
				await navigator.share({ title: p.name, url });
				return;
			}
			await navigator.clipboard.writeText(url);
			copied = true;
			setTimeout(() => (copied = false), 2000);
		} catch {
			// The shopper closed the share sheet.
		}
	}
</script>

<svelte:head>
	<title>{seo.title}</title>
	{#if seo.description}<meta name="description" content={seo.description} />{/if}
	<link rel="canonical" href={seo.url} />
	<meta property="og:type" content="product" />
	<meta property="og:site_name" content={data.store.name} />
	<meta property="og:title" content={seo.title} />
	{#if seo.description}<meta property="og:description" content={seo.description} />{/if}
	<meta property="og:url" content={seo.url} />
	{#if seo.image}
		<meta property="og:image" content={seo.image} />
		<meta name="twitter:card" content="summary_large_image" />
	{/if}
	<!-- eslint-disable-next-line svelte/no-at-html-tags -- jsonLdScript escapes "<" -->
	{@html seo.jsonLd}
</svelte:head>

<div class="mx-auto max-w-7xl px-4 pt-5 pb-24 sm:px-8 lg:pb-8">
	<nav class="mb-5 flex min-w-0 items-center gap-1.5 text-sm text-ink-mute" aria-label="Breadcrumb">
		<a href="/" class="shrink-0 hover:text-ink">Home</a>
		<Icon name="chevron_right" size={16} class="shrink-0" />
		{#if p.categorySlug}
			<a href="/products?category={p.categorySlug}" class="shrink-0 hover:text-ink">
				{p.categoryName}
			</a>
		{:else}
			<a href="/products" class="shrink-0 hover:text-ink">Products</a>
		{/if}
		<Icon name="chevron_right" size={16} class="shrink-0" />
		<span class="truncate text-ink-soft" aria-current="page">{p.name}</span>
	</nav>

	<div class="grid gap-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:gap-14">
		<!-- Photos -->
		<div
			class="min-w-0 lg:sticky lg:top-32 lg:grid lg:grid-cols-[4.5rem_minmax(0,1fr)] lg:items-start lg:gap-4 lg:self-start"
		>
			{#if data.images.length > 1}
				<div class="hidden flex-col gap-3 lg:flex">
					{#each data.images as img, i (img.id)}
						<button
							type="button"
							class="relative aspect-square overflow-hidden rounded-[var(--sf-radius-sm)] border-2 bg-surface-2 transition-all duration-300 {i ===
							imageIndex
								? 'border-brand'
								: 'border-transparent opacity-70 hover:opacity-100'}"
							onclick={() => go(i)}
							aria-label="Show photo {i + 1}"
							aria-pressed={i === imageIndex}
						>
							<Photo src={img.url} />
						</button>
					{/each}
				</div>
			{/if}

			<div class="relative min-w-0 {data.images.length > 1 ? '' : 'lg:col-span-2'}">
				<div
					class="group relative overflow-hidden rounded-[var(--sf-radius)] border border-line bg-surface-2"
				>
					{#if data.images.length}
						<div
							bind:this={track}
							onscroll={onTrackScroll}
							class="sf-gallery flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain"
						>
							{#each data.images as img, i (img.id)}
								<div
									class="relative w-full shrink-0 snap-center overflow-hidden {ratio} [@media(hover:hover)]:cursor-zoom-in"
									onpointermove={onZoomMove}
									onpointerleave={() => (zoom = null)}
									role="presentation"
								>
									<Photo
										src={img.url}
										alt={img.alt || p.name}
										loading={i === 0 ? 'eager' : 'lazy'}
										priority={i === 0}
										class="transition-transform duration-300 ease-out"
										style={zoom && i === imageIndex
											? `transform: scale(1.9); transform-origin: ${zoom.x}% ${zoom.y}%`
											: undefined}
									/>
								</div>
							{/each}
						</div>
						{#if data.images.length > 1}
							<button
								type="button"
								class="absolute top-1/2 left-3 hidden size-11 -translate-y-1/2 place-items-center rounded-full bg-surface/90 text-ink opacity-0 shadow-md backdrop-blur transition-all duration-300 group-hover:opacity-100 hover:scale-105 lg:grid"
								onclick={() => go(imageIndex - 1)}
								aria-label="Previous photo"
							>
								<Icon name="chevron_left" />
							</button>
							<button
								type="button"
								class="absolute top-1/2 right-3 hidden size-11 -translate-y-1/2 place-items-center rounded-full bg-surface/90 text-ink opacity-0 shadow-md backdrop-blur transition-all duration-300 group-hover:opacity-100 hover:scale-105 lg:grid"
								onclick={() => go(imageIndex + 1)}
								aria-label="Next photo"
							>
								<Icon name="chevron_right" />
							</button>
							<span
								class="absolute right-3 bottom-3 rounded-full bg-ink/70 px-2.5 py-1 text-xs font-medium text-white tabular-nums backdrop-blur lg:hidden"
							>
								{imageIndex + 1} / {data.images.length}
							</span>
						{/if}
					{:else}
						<div class="grid {ratio} place-items-center text-ink-faint">
							<Icon name="image" size={56} />
						</div>
					{/if}
					{#if off > 0}
						<span
							class="pointer-events-none absolute top-3 left-3 rounded-full bg-brand px-2.5 py-1 text-xs font-semibold text-white shadow-sm"
						>
							{off}% off
						</span>
					{/if}
				</div>

				{#if data.images.length > 1}
					<div class="mt-3 flex justify-center gap-1.5 lg:hidden">
						{#each data.images as img, i (img.id)}
							<button
								type="button"
								class="h-1.5 rounded-full transition-all duration-300 {i === imageIndex
									? 'w-6 bg-brand'
									: 'w-1.5 bg-line-2'}"
								onclick={() => go(i)}
								aria-label="Show photo {i + 1}"
							></button>
						{/each}
					</div>
				{/if}
			</div>
		</div>

		<!-- Details -->
		<div class="min-w-0">
			<div class="flex items-start justify-between gap-4">
				<div class="min-w-0">
					{#if p.categorySlug}
						<a
							href="/products?category={p.categorySlug}"
							class="text-xs font-semibold tracking-[0.14em] text-brand-strong uppercase hover:underline"
						>
							{p.categoryName}
						</a>
					{/if}
					<h1
						class="mt-1.5 text-[clamp(1.5rem,2.8vw,2.25rem)] leading-[1.15] font-semibold tracking-[-0.03em] text-ink"
					>
						{p.name}
					</h1>
				</div>
				<button
					type="button"
					class="interactive mt-1 grid size-10 shrink-0 place-items-center rounded-full border border-line text-ink-soft hover:bg-surface-2 hover:text-ink"
					onclick={share}
					aria-label={copied ? 'Link copied' : 'Share this product'}
					title={copied ? 'Link copied' : 'Share'}
				>
					<Icon name={copied ? 'check' : 'ios_share'} size={18} />
				</button>
			</div>

			{#if data.rating.count}
				<a
					href="#reviews"
					class="mt-3 inline-flex items-center gap-2 text-sm text-ink-soft hover:text-ink"
				>
					<Stars rating={data.rating.average} />
					<span class="font-medium text-ink tabular-nums">{data.rating.average.toFixed(1)}</span>
					<span class="text-ink-mute underline-offset-2 hover:underline">
						{data.rating.count} review{data.rating.count === 1 ? '' : 's'}
					</span>
				</a>
			{/if}

			<div class="mt-5 rounded-[var(--sf-radius)] bg-surface-2/70 px-5 py-4">
				{#if variant}
					<div class="flex flex-wrap items-baseline gap-x-3 gap-y-1">
						{#key variant.id}
							<span
								class="text-3xl font-semibold tracking-[-0.02em] text-ink tabular-nums"
								in:fade={{ duration: 200 }}
							>
								{formatINR(variant.pricePaise)}
							</span>
						{/key}
						{#if saving && variant.mrpPaise}
							<s class="text-sm text-ink-mute tabular-nums">MRP {formatINR(variant.mrpPaise)}</s>
						{/if}
					</div>
					<p class="mt-1 flex flex-wrap gap-x-3 text-xs text-ink-mute">
						{#if saving}
							<span class="font-semibold text-brand-strong">
								You save {formatINR(saving)} ({off}%)
							</span>
						{/if}
						{#if taxNote}<span>{taxNote}</span>{/if}
					</p>
				{:else}
					<p class="text-sm text-ink-mute">Choose an option to see the price.</p>
				{/if}
			</div>

			<form
				id="buy-form"
				method="POST"
				action="?/add"
				class="mt-6 space-y-6"
				use:enhance={() => {
					submitting = true;
					return async ({ result, update }) => {
						await update({ reset: false });
						submitting = false;
						if (result.type === 'success' && result.data?.added) showAdded();
					};
				}}
			>
				{#each p.options as option, oi (option.name)}
					<fieldset>
						<legend class="mb-2.5 text-sm text-ink-mute">
							{option.name}: <span class="font-semibold text-ink">{chosen[oi]}</span>
						</legend>
						<div class="flex flex-wrap gap-2">
							{#each option.values as value (value)}
								{@const can = possible(oi, value)}
								{@const on = chosen[oi] === value}
								<button
									type="button"
									class="interactive relative min-h-11 min-w-12 rounded-[var(--sf-radius-sm)] border px-4 text-sm font-medium transition-all duration-200 {on
										? 'border-ink bg-ink text-white shadow-sm'
										: 'border-line-2 bg-surface text-ink hover:border-ink'} {can || on
										? ''
										: 'text-ink-faint line-through decoration-ink-faint'}"
									aria-pressed={on}
									onclick={() => choose(oi, value)}
								>
									{value}
								</button>
							{/each}
						</div>
					</fieldset>
				{/each}

				<input type="hidden" name="variantId" value={variant?.id ?? ''} />

				<div class="flex flex-wrap items-end gap-x-5 gap-y-3">
					<div>
						<label for="quantity" class="mb-2.5 block text-sm text-ink-mute">Quantity</label>
						<div
							class="flex h-12 w-36 items-center rounded-[var(--sf-radius-sm)] border border-line-2 bg-surface"
						>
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
								class="h-full w-full min-w-0 border-0 bg-transparent p-0 text-center text-sm font-medium text-ink tabular-nums focus:ring-0"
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
					</div>
					<div class="pb-3 text-sm">
						{#if !variant}
							<span class="text-ink-mute">This combination is not available.</span>
						{:else if !variant.available}
							<span class="flex items-center gap-1.5 font-medium text-danger-strong">
								<Icon name="block" size={18} /> Out of stock
							</span>
						{:else if variant.maxQuantity != null && variant.maxQuantity <= 5}
							<span class="flex items-center gap-2 font-medium text-warn-ink">
								<span class="size-2 animate-pulse rounded-full bg-warning"></span>
								Only {variant.maxQuantity} left
							</span>
						{:else}
							<span class="flex items-center gap-2 font-medium text-brand-strong">
								<span class="size-2 rounded-full bg-brand"></span> In stock
							</span>
						{/if}
					</div>
				</div>
				{#if p.moq > 1}
					<p class="-mt-3 text-xs text-ink-mute">Minimum order: {p.moq}</p>
				{/if}

				{#if form?.error}
					<Alert tone="danger">{form.error}</Alert>
				{/if}

				<div bind:this={actions}>
					{#if variant?.available}
						<div class="flex flex-col gap-2.5 sm:flex-row">
							<Button
								type="submit"
								size="lg"
								block
								icon="shopping_bag"
								loading={submitting}
								class="h-12"
							>
								Add to cart
							</Button>
							<Button
								type="submit"
								name="buyNow"
								value="1"
								variant="secondary"
								size="lg"
								block
								class="h-12"
							>
								Buy now
							</Button>
						</div>
					{/if}
				</div>
			</form>

			<ul class="mt-6 grid grid-cols-2 gap-2.5 text-xs">
				<li class="flex items-center gap-2.5 rounded-[var(--sf-radius-sm)] border border-line p-3">
					<Icon name="local_shipping" size={20} class="shrink-0 text-brand-strong" />
					<span class="text-ink-soft">
						{s.shippingFeePaise === 0
							? 'Free delivery'
							: s.freeShippingOverPaise != null
								? `Free over ${formatINR(s.freeShippingOverPaise)}`
								: 'Tracked delivery'}
					</span>
				</li>
				<li class="flex items-center gap-2.5 rounded-[var(--sf-radius-sm)] border border-line p-3">
					<Icon name="autorenew" size={20} class="shrink-0 text-brand-strong" />
					<span class="text-ink-soft">
						{s.returnWindowDays ? `${s.returnWindowDays}-day returns` : 'Help with any issue'}
					</span>
				</li>
				<li class="flex items-center gap-2.5 rounded-[var(--sf-radius-sm)] border border-line p-3">
					<Icon name="lock" size={20} class="shrink-0 text-brand-strong" />
					<span class="text-ink-soft">Secure payment</span>
				</li>
				<li class="flex items-center gap-2.5 rounded-[var(--sf-radius-sm)] border border-line p-3">
					<Icon name="receipt_long" size={20} class="shrink-0 text-brand-strong" />
					<span class="text-ink-soft">{s.gstRegistered ? 'GST invoice' : 'Invoice'}</span>
				</li>
			</ul>

			<div class="mt-6 divide-y divide-line border-y border-line">
				{#each panels as panel (panel.id)}
					{@const isOpen = open === panel.id}
					<div>
						<h2>
							<button
								type="button"
								class="flex w-full items-center justify-between gap-4 py-4 text-left text-sm font-semibold text-ink"
								aria-expanded={isOpen}
								aria-controls="panel-{panel.id}"
								onclick={() => (open = isOpen ? '' : panel.id)}
							>
								{panel.title}
								<Icon
									name="expand_more"
									size={20}
									class="text-ink-mute transition-transform duration-300 {isOpen
										? 'rotate-180'
										: ''}"
								/>
							</button>
						</h2>
						<div
							id="panel-{panel.id}"
							class="grid transition-[grid-template-rows] duration-300 ease-(--ease-out-soft) {isOpen
								? 'grid-rows-[1fr]'
								: 'grid-rows-[0fr]'}"
						>
							<div class="min-h-0 overflow-hidden" inert={!isOpen}>
								<p class="pb-5 text-sm leading-relaxed whitespace-pre-line text-ink-soft">
									{panel.body}
								</p>
							</div>
						</div>
					</div>
				{/each}
			</div>
		</div>
	</div>

	<!-- Reviews -->
	<section id="reviews" class="mt-16 scroll-mt-28 sm:mt-20" use:reveal>
		<div class="flex flex-wrap items-end justify-between gap-3">
			<h2 class="text-[clamp(1.4rem,2.4vw,1.9rem)] font-semibold tracking-[-0.03em] text-ink">
				Customer reviews
			</h2>
		</div>
		{#if data.rating.count}
			<div class="mt-6 grid gap-8 md:grid-cols-[18rem_minmax(0,1fr)] lg:gap-12">
				<div class="md:sticky md:top-32 md:self-start">
					<div class="rounded-[var(--sf-radius)] border border-line bg-surface p-6">
						<div class="flex items-center gap-4">
							<span class="text-5xl font-semibold tracking-[-0.03em] text-ink tabular-nums">
								{data.rating.average.toFixed(1)}
							</span>
							<div>
								<Stars rating={data.rating.average} size={18} />
								<p class="mt-0.5 text-xs text-ink-mute">
									{data.rating.count} review{data.rating.count === 1 ? '' : 's'}
								</p>
							</div>
						</div>
						<ul class="mt-5 space-y-2">
							{#each [5, 4, 3, 2, 1] as n (n)}
								{@const c = data.rating.stars[n - 1] ?? 0}
								<li class="flex items-center gap-2.5 text-xs text-ink-mute">
									<span class="w-8 tabular-nums">{n} ★</span>
									<span class="h-2 flex-1 overflow-hidden rounded-full bg-surface-2">
										<span
											class="block h-full rounded-full bg-warning transition-[width] duration-700"
											style="width: {(c / data.rating.count) * 100}%"
										></span>
									</span>
									<span class="w-6 text-right tabular-nums">{c}</span>
								</li>
							{/each}
						</ul>
						<p class="mt-5 flex gap-2 text-xs leading-relaxed text-ink-mute">
							<Icon name="verified" size={16} filled class="shrink-0 text-brand-strong" />
							Only customers who bought and received this product can review it.
						</p>
					</div>
				</div>
				<div class="min-w-0">
					<ul class="space-y-4">
						{#each data.reviews as r, i (r.id)}
							<li
								class="rounded-[var(--sf-radius)] border border-line bg-surface p-5 sm:p-6"
								use:reveal={i * 60}
							>
								<div class="flex items-start gap-3">
									<span
										class="grid size-10 shrink-0 place-items-center rounded-full bg-brand-soft text-sm font-semibold text-brand-ink"
										aria-hidden="true"
									>
										{r.authorName.slice(0, 1).toUpperCase()}
									</span>
									<div class="min-w-0 flex-1">
										<div class="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
											<p class="text-sm font-semibold text-ink">{r.authorName}</p>
											<span class="text-xs text-ink-mute">
												{formatDate(r.createdAt)}{r.edited ? ' · edited' : ''}
											</span>
										</div>
										<p
											class="mt-0.5 inline-flex items-center gap-1 text-xs font-medium text-brand-strong"
										>
											<Icon name="verified" size={14} filled /> Verified buyer
										</p>
									</div>
								</div>
								<div class="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1">
									<Stars rating={r.rating} size={15} />
									{#if r.title}<p class="font-semibold text-ink">{r.title}</p>{/if}
								</div>
								{#if r.body}
									<p class="mt-2 text-sm leading-relaxed whitespace-pre-line text-ink-soft">
										{r.body}
									</p>
								{/if}
								{#if r.reply}
									<div
										class="mt-4 rounded-[var(--sf-radius-sm)] border-l-2 border-brand bg-surface-2 px-4 py-3 text-sm"
									>
										<p class="text-xs font-semibold text-ink">Reply from {data.store.name}</p>
										<p class="mt-1 whitespace-pre-line text-ink-soft">{r.reply}</p>
									</div>
								{/if}
							</li>
						{/each}
					</ul>
					{#if data.reviewPage > 1 || data.reviews.length === data.reviewPageSize}
						<div class="mt-5 flex gap-2">
							{#if data.reviewPage > 1}
								<Button
									variant="secondary"
									size="sm"
									href="?reviews={data.reviewPage - 1}#reviews"
									data-sveltekit-noscroll
									icon="chevron_left"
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
									trailingIcon="chevron_right"
								>
									Older reviews
								</Button>
							{/if}
						</div>
					{/if}
				</div>
			</div>
		{:else}
			<div
				class="mt-5 flex items-center gap-4 rounded-[var(--sf-radius)] border border-dashed border-line-2 bg-surface px-5 py-6"
			>
				<span
					class="grid size-11 shrink-0 place-items-center rounded-full bg-surface-2 text-ink-mute"
				>
					<Icon name="reviews" size={22} />
				</span>
				<p class="text-sm text-ink-mute">
					No reviews yet. Customers who buy this product can review it once it is delivered.
				</p>
			</div>
		{/if}
	</section>

	<!-- Bought in the same orders -->
	{#if data.together.length}
		<section class="mt-16 sm:mt-20">
			<SectionHeading
				theme={data.theme}
				title="Often bought together"
				eyebrow="From other orders"
			/>
			<ProductGrid products={data.together} theme={data.theme} rail />
		</section>
	{/if}

	<!-- Related -->
	{#if data.related.length}
		<section class="mt-16 sm:mt-20">
			<SectionHeading
				theme={data.theme}
				title="You may also like"
				eyebrow="Keep browsing"
				href={p.categorySlug ? `/products?category=${p.categorySlug}` : '/products'}
			/>
			<ProductGrid products={data.related} theme={data.theme} rail />
		</section>
	{/if}
</div>

<!-- Sticky buy bar on phones -->
{#if showBar && variant && !added}
	<div
		class="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/95 px-4 py-3 shadow-[0_-8px_24px_-12px_rgb(0_0_0/0.2)] backdrop-blur-md lg:hidden"
		style="padding-bottom: max(0.75rem, env(safe-area-inset-bottom))"
		transition:fly={{ y: 80, duration: 300, easing: cubicOut }}
	>
		<div class="flex items-center gap-3">
			<div class="min-w-0 flex-1">
				<p class="truncate text-xs text-ink-mute">{p.name}</p>
				<p class="font-semibold text-ink tabular-nums">{formatINR(variant.pricePaise)}</p>
			</div>
			{#if variant.available}
				<Button type="submit" form="buy-form" icon="shopping_bag" loading={submitting} size="lg">
					Add to cart
				</Button>
			{:else}
				<span class="text-sm font-medium text-danger-strong">Out of stock</span>
			{/if}
		</div>
	</div>
{/if}

<!-- Added to cart -->
{#if added}
	<div
		class="fixed inset-x-3 bottom-3 z-50 sm:inset-x-auto sm:top-28 sm:right-6 sm:bottom-auto sm:w-[23rem]"
		role="status"
		transition:fly={{ y: 24, duration: 320, easing: cubicOut }}
	>
		<div
			class="overflow-hidden rounded-[var(--sf-radius)] border border-line bg-surface shadow-[0_24px_48px_-16px_rgb(0_0_0/0.3)]"
		>
			<div class="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
				<p class="flex items-center gap-2 text-sm font-semibold text-brand-strong">
					<Icon name="check_circle" size={19} filled /> Added to your cart
				</p>
				<button
					type="button"
					class="grid size-8 place-items-center rounded-full text-ink-mute hover:bg-surface-2 hover:text-ink"
					onclick={() => (added = null)}
					aria-label="Close"
				>
					<Icon name="close" size={18} />
				</button>
			</div>
			<div class="flex gap-3 p-4">
				<div
					class="relative size-16 shrink-0 overflow-hidden rounded-[var(--sf-radius-sm)] border border-line bg-surface-2"
				>
					{#if added.image}
						<Photo src={added.image} loading="eager" />
					{/if}
				</div>
				<div class="min-w-0 text-sm">
					<p class="line-clamp-2 font-medium text-ink">{added.name}</p>
					<p class="mt-0.5 text-xs text-ink-mute">
						{#if added.label}{added.label} ·
						{/if}Qty {added.quantity}
					</p>
				</div>
			</div>
			<div class="grid grid-cols-2 gap-2 px-4 pb-4">
				<Button href="/cart" variant="secondary" block>View cart</Button>
				<Button href="/checkout" block trailingIcon="arrow_forward">Checkout</Button>
			</div>
		</div>
	</div>
{/if}

<style>
	.sf-gallery {
		scrollbar-width: none;
	}
	.sf-gallery::-webkit-scrollbar {
		display: none;
	}
</style>
