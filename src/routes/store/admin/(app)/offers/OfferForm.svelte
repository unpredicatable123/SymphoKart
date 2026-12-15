<script lang="ts">
	import { enhance } from '$app/forms';
	import Alert from '$lib/components/Alert.svelte';
	import Badge from '$lib/components/Badge.svelte';
	import Button from '$lib/components/Button.svelte';
	import TextField from '$lib/components/TextField.svelte';
	import type { OfferFormValues } from './form-values';

	let {
		initial,
		errors = {},
		pickables,
		action = '',
		submitLabel
	}: {
		initial: OfferFormValues;
		errors?: Record<string, string>;
		pickables: {
			products: { id: string; name: string; status: string }[];
			categories: { id: string; name: string }[];
		};
		action?: string;
		submitLabel: string;
	} = $props();

	// svelte-ignore state_referenced_locally
	let v = $state(structuredClone(initial));
	let search = $state('');
	let busy = $state(false);

	const matches = $derived(
		pickables.products
			.filter((p) => !search || p.name.toLowerCase().includes(search.toLowerCase()))
			.slice(0, 50)
	);
	const productName = (id: string) => pickables.products.find((p) => p.id === id)?.name;

	const kinds = [
		{ value: 'percent', label: 'Percentage off', hint: 'e.g. 10% off' },
		{ value: 'amount', label: 'Amount off', hint: 'e.g. ₹100 off' },
		{ value: 'free_shipping', label: 'Free delivery', hint: 'No delivery charge' }
	];
	const scopes = [
		{ value: 'all', label: 'Everything' },
		{ value: 'categories', label: 'Chosen categories' },
		{ value: 'products', label: 'Chosen products' }
	];
	const radio =
		'flex cursor-pointer items-start gap-2 rounded-xl border border-line p-3 text-ui has-checked:border-brand has-checked:bg-brand-soft';
</script>

<form
	method="POST"
	{action}
	class="space-y-6"
	use:enhance={() => {
		busy = true;
		return async ({ update }) => {
			await update({ reset: false });
			busy = false;
		};
	}}
>
	{#if errors.form}<Alert tone="danger">{errors.form}</Alert>{/if}

	<section class="card space-y-4 p-5 sm:p-6">
		<h2 class="section-title">The offer</h2>
		<TextField
			label="Name"
			name="name"
			maxlength={60}
			required
			bind:value={v.name}
			placeholder="Diwali sale"
			hint="Shoppers see this in their cart and on the invoice."
			error={errors.name}
		/>

		<fieldset>
			<legend class="mb-2 text-ui font-medium text-ink-soft">How shoppers get it</legend>
			<div class="grid gap-2 sm:grid-cols-2">
				<label class={radio}>
					<input type="radio" name="trigger" value="code" bind:group={v.trigger} class="mt-0.5" />
					<span>
						<span class="block font-medium text-ink">With a coupon code</span>
						<span class="text-xs text-ink-mute">They enter it in the cart or at checkout</span>
					</span>
				</label>
				<label class={radio}>
					<input type="radio" name="trigger" value="auto" bind:group={v.trigger} class="mt-0.5" />
					<span>
						<span class="block font-medium text-ink">Automatically</span>
						<span class="text-xs text-ink-mute">Applies by itself when the cart qualifies</span>
					</span>
				</label>
			</div>
		</fieldset>
		{#if v.trigger === 'code'}
			<TextField
				label="Code"
				name="code"
				maxlength={24}
				required
				bind:value={v.code}
				placeholder="DIWALI10"
				class="font-mono uppercase"
				hint="Letters and numbers. Not case-sensitive for shoppers."
				error={errors.code}
			/>
		{/if}

		<fieldset>
			<legend class="mb-2 text-ui font-medium text-ink-soft">What it gives</legend>
			<div class="grid gap-2 sm:grid-cols-3">
				{#each kinds as k (k.value)}
					<label class={radio}>
						<input type="radio" name="kind" value={k.value} bind:group={v.kind} class="mt-0.5" />
						<span>
							<span class="block font-medium text-ink">{k.label}</span>
							<span class="text-xs text-ink-mute">{k.hint}</span>
						</span>
					</label>
				{/each}
			</div>
			{#if errors.kind}<p class="mt-1 text-xs text-danger-strong">{errors.kind}</p>{/if}
		</fieldset>
		<div class="grid gap-4 sm:grid-cols-2">
			{#if v.kind === 'percent'}
				<TextField
					label="Percentage off"
					name="percent"
					inputmode="decimal"
					required
					bind:value={v.percent}
					placeholder="10"
					hint="Up to 90%."
					error={errors.percent}
				/>
				<TextField
					label="Most it can take off (₹, optional)"
					name="maxDiscount"
					inputmode="decimal"
					bind:value={v.maxDiscount}
					placeholder="200"
					error={errors.maxDiscount}
				/>
			{:else if v.kind === 'amount'}
				<TextField
					label="Amount off (₹)"
					name="amount"
					inputmode="decimal"
					required
					bind:value={v.amount}
					placeholder="100"
					error={errors.amount}
				/>
			{/if}
			<TextField
				label="Minimum spend (₹, optional)"
				name="minSubtotal"
				inputmode="decimal"
				bind:value={v.minSubtotal}
				placeholder="999"
				hint="On the items the offer covers, before delivery."
				error={errors.minSubtotal}
			/>
		</div>
	</section>

	<section class="card space-y-4 p-5 sm:p-6">
		<h2 class="section-title">What it covers</h2>
		<div class="flex flex-wrap gap-2" role="radiogroup" aria-label="What it covers">
			{#each scopes as sc (sc.value)}
				<label
					class="cursor-pointer rounded-full border border-line-2 px-3 py-1.5 text-ui has-checked:border-brand has-checked:bg-brand-soft has-checked:text-brand-ink"
				>
					<input
						type="radio"
						name="appliesTo"
						value={sc.value}
						bind:group={v.appliesTo}
						class="sr-only"
					/>
					{sc.label}
				</label>
			{/each}
		</div>
		{#if errors.appliesTo}<p class="text-xs text-danger-strong">{errors.appliesTo}</p>{/if}

		{#if v.appliesTo === 'categories'}
			{#if pickables.categories.length}
				<div class="grid gap-2 sm:grid-cols-2">
					{#each pickables.categories as c (c.id)}
						<label class="flex items-center gap-2 text-ui text-ink">
							<input
								type="checkbox"
								name="categoryIds"
								value={c.id}
								bind:group={v.categoryIds}
								class="rounded border-line-2"
							/>
							{c.name}
						</label>
					{/each}
				</div>
			{:else}
				<p class="text-ui text-ink-mute">
					You have no categories yet. <a href="/admin/categories" class="underline">Add some</a>.
				</p>
			{/if}
		{:else if v.appliesTo === 'products'}
			{#each v.productIds as id (id)}<input type="hidden" name="productIds" value={id} />{/each}
			{#if v.productIds.length}
				<div class="flex flex-wrap gap-2">
					{#each v.productIds as id (id)}
						<span
							class="inline-flex items-center gap-1 rounded-full bg-surface-2 py-1 pr-1 pl-3 text-xs text-ink"
						>
							{productName(id) ?? 'Removed product'}
							<button
								type="button"
								class="grid size-5 place-items-center rounded-full hover:bg-line"
								aria-label="Remove {productName(id) ?? 'product'}"
								onclick={() => (v.productIds = v.productIds.filter((x) => x !== id))}
							>
								×
							</button>
						</span>
					{/each}
				</div>
			{/if}
			<input
				type="search"
				placeholder="Search products to add"
				aria-label="Search products"
				bind:value={search}
				class="h-9 w-full rounded-xl border border-line-2 bg-surface px-3 text-ui text-ink focus:border-brand focus:ring-0"
			/>
			<ul class="max-h-60 divide-y divide-line overflow-y-auto rounded-xl border border-line">
				{#each matches as p (p.id)}
					<li>
						<label
							class="flex cursor-pointer items-center gap-3 px-3 py-2 text-ui hover:bg-surface-2"
						>
							<input
								type="checkbox"
								checked={v.productIds.includes(p.id)}
								onchange={(e) =>
									(v.productIds = e.currentTarget.checked
										? [...v.productIds, p.id]
										: v.productIds.filter((x) => x !== p.id))}
								class="rounded border-line-2"
							/>
							<span class="min-w-0 flex-1 truncate text-ink">{p.name}</span>
							{#if p.status !== 'active'}<Badge tone="neutral">Draft</Badge>{/if}
						</label>
					</li>
				{:else}
					<li class="px-3 py-2 text-ui text-ink-mute">No matching products.</li>
				{/each}
			</ul>
		{/if}
	</section>

	<section class="card space-y-4 p-5 sm:p-6">
		<h2 class="section-title">When and how often</h2>
		<div class="grid gap-4 sm:grid-cols-2">
			<TextField
				label="Starts (optional)"
				name="startsAt"
				type="datetime-local"
				bind:value={v.startsAt}
				hint="India time. Empty: straight away."
				error={errors.startsAt}
			/>
			<TextField
				label="Ends (optional)"
				name="endsAt"
				type="datetime-local"
				bind:value={v.endsAt}
				hint="Empty: until you switch it off."
				error={errors.endsAt}
			/>
			<TextField
				label="Uses in all (optional)"
				name="usageLimit"
				inputmode="numeric"
				bind:value={v.usageLimit}
				placeholder="No limit"
				hint="Paid orders that can use it."
				error={errors.usageLimit}
			/>
			<TextField
				label="Uses per customer (optional)"
				name="perCustomerLimit"
				inputmode="numeric"
				bind:value={v.perCustomerLimit}
				placeholder="No limit"
				hint="Counted by email address."
				error={errors.perCustomerLimit}
			/>
		</div>
		<label class="flex items-start gap-2 text-ui text-ink">
			<input
				type="checkbox"
				name="firstOrderOnly"
				bind:checked={v.firstOrderOnly}
				class="mt-0.5 rounded border-line-2"
			/>
			<span>
				First order only
				<span class="block text-xs text-ink-mute">
					For shoppers who have not paid for an order at your store before.
				</span>
			</span>
		</label>
		<label class="flex items-start gap-2 text-ui text-ink">
			<input
				type="checkbox"
				name="active"
				bind:checked={v.active}
				class="mt-0.5 rounded border-line-2"
			/>
			<span>
				On
				<span class="block text-xs text-ink-mute">
					Switch off to pause the offer without losing it.
				</span>
			</span>
		</label>
	</section>

	<p class="text-xs text-ink-mute">
		Each order gets one offer: the one that saves the shopper most. The discount comes off the price
		before GST, so the invoice shows GST on the discounted value.
	</p>

	<div class="flex justify-end gap-2">
		<Button href="/admin/offers" variant="ghost">Cancel</Button>
		<Button type="submit" icon="check" loading={busy}>{submitLabel}</Button>
	</div>
</form>
