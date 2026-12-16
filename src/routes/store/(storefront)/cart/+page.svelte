<script lang="ts">
	import { enhance } from '$app/forms';
	import Alert from '$lib/components/Alert.svelte';
	import Button from '$lib/components/Button.svelte';
	import EmptyState from '$lib/components/EmptyState.svelte';
	import Icon from '$lib/components/Icon.svelte';
	import Photo from '$lib/components/storefront/Photo.svelte';
	import OrderTotals from '$lib/components/storefront/OrderTotals.svelte';
	import CouponBox from '$lib/components/storefront/CouponBox.svelte';
	import ProductGrid from '$lib/components/storefront/ProductGrid.svelte';
	import SectionHeading from '$lib/components/storefront/themes/SectionHeading.svelte';
	import { formatINR } from '$lib/format';

	let { data, form } = $props();
	const blocked = $derived(data.lines.some((l) => l.problem));
</script>

<svelte:head>
	<title>Cart · {data.store.name}</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<div class="mx-auto max-w-6xl px-4 pt-8 sm:px-8">
	<h1 class="text-2xl font-semibold tracking-[-0.025em] text-ink">Your cart</h1>

	{#if !data.lines.length}
		<div class="mt-8">
			<EmptyState icon="shopping_bag" title="Your cart is empty">
				Find something you like and add it here.
				{#snippet action()}
					<Button href="/products">Browse products</Button>
				{/snippet}
			</EmptyState>
		</div>
	{:else}
		<div class="mt-6 grid gap-8 lg:grid-cols-[1fr_22rem]">
			<ul class="divide-y divide-line rounded-2xl border border-line bg-surface shadow-sm">
				{#each data.lines as line (line.variantId)}
					{@const t = data.totals.lines[data.lines.indexOf(line)]}
					<li class="flex gap-4 p-4 sm:p-5">
						<a
							href="/products/{line.productSlug}"
							class="relative size-20 shrink-0 overflow-hidden rounded-xl bg-surface-2 sm:size-24"
						>
							{#if line.image}
								<Photo src={line.image} />
							{:else}
								<div class="grid size-full place-items-center text-ink-faint">
									<Icon name="image" />
								</div>
							{/if}
						</a>
						<div class="flex min-w-0 flex-1 flex-col gap-1">
							<div class="flex items-start justify-between gap-3">
								<div class="min-w-0">
									<a
										href="/products/{line.productSlug}"
										class="font-medium text-ink hover:underline"
									>
										{line.name}
									</a>
									{#if line.variantLabel}<p class="text-xs text-ink-mute">
											{line.variantLabel}
										</p>{/if}
								</div>
								<p class="text-sm font-semibold text-ink tabular-nums">
									{formatINR((t?.totalPaise ?? 0) + (t?.discountPaise ?? 0))}
								</p>
							</div>
							<p class="text-xs text-ink-mute tabular-nums">
								{formatINR(line.unitPricePaise)} each
								{#if line.mrpPaise}<s class="ml-1">{formatINR(line.mrpPaise)}</s>{/if}
							</p>
							<div class="mt-auto flex flex-wrap items-center gap-3 pt-2">
								<form method="POST" action="?/update" use:enhance class="flex items-center gap-2">
									<input type="hidden" name="variantId" value={line.variantId} />
									<label class="sr-only" for="q-{line.variantId}">Quantity</label>
									<input
										id="q-{line.variantId}"
										name="quantity"
										type="number"
										inputmode="numeric"
										min={line.moq}
										max={line.maxQuantity ?? 999}
										value={line.quantity}
										class="h-9 w-20 rounded-xl border-line-2 bg-surface text-center text-sm tabular-nums focus:border-brand focus:ring-0"
										onchange={(e) => e.currentTarget.form?.requestSubmit()}
									/>
									<noscript>
										<Button type="submit" variant="secondary" size="sm">Update</Button>
									</noscript>
								</form>
								<form method="POST" action="?/remove" use:enhance>
									<input type="hidden" name="variantId" value={line.variantId} />
									<button
										type="submit"
										class="text-xs font-medium text-ink-mute hover:text-danger-strong"
									>
										Remove
									</button>
								</form>
							</div>
							{#if line.problem}
								<p class="mt-1 flex items-center gap-1 text-xs font-medium text-danger-strong">
									<Icon name="error" size={16} />{line.problem}
								</p>
							{/if}
						</div>
					</li>
				{/each}
			</ul>

			<aside
				class="h-fit rounded-2xl border border-line bg-surface p-5 shadow-sm lg:sticky lg:top-24"
			>
				<h2 class="mb-4 font-semibold text-ink">Order summary</h2>
				<div class="mb-4">
					<CouponBox
						couponCode={data.couponCode}
						offer={data.offer}
						codeNote={data.codeNote}
						savingPaise={data.savingPaise}
						error={form && 'couponError' in form ? form.couponError : null}
					/>
				</div>
				<OrderTotals
					totals={data.totals}
					gstRegistered={data.settings.gstRegistered}
					pricesIncludeGst={data.settings.pricesIncludeGst}
					addressKnown={false}
					discountLabel={data.offer?.name ?? null}
				/>
				{#if form && 'error' in form && form.error}<div class="mt-3">
						<Alert tone="danger">{form.error}</Alert>
					</div>{/if}
				<div class="mt-5">
					{#if blocked}
						<Button size="lg" block disabled>Fix your cart to continue</Button>
					{:else}
						<Button href="/checkout" size="lg" block trailingIcon="arrow_forward">Check out</Button>
					{/if}
				</div>
				<a href="/products" class="mt-3 block text-center text-sm text-ink-mute hover:text-ink">
					Continue shopping
				</a>
			</aside>
		</div>

		{#if data.suggestions.products.length}
			<section class="mt-16 sm:mt-20">
				<SectionHeading
					theme={data.theme}
					title={data.suggestions.together ? 'Goes well with your cart' : 'You may also like'}
					eyebrow={data.suggestions.together ? 'From other orders' : 'Keep browsing'}
					href="/products"
				/>
				<ProductGrid products={data.suggestions.products} theme={data.theme} rail />
			</section>
		{/if}
	{/if}
</div>
