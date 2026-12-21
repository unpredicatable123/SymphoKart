<script lang="ts">
	import { untrack } from 'svelte';
	import { enhance } from '$app/forms';
	import { goto } from '$app/navigation';
	import Alert from '$lib/components/Alert.svelte';
	import Button from '$lib/components/Button.svelte';
	import Icon from '$lib/components/Icon.svelte';
	import SelectField from '$lib/components/SelectField.svelte';
	import TextareaField from '$lib/components/TextareaField.svelte';
	import TextField from '$lib/components/TextField.svelte';
	import NewCategory from '$lib/components/merchant/NewCategory.svelte';
	import AiWriter from '$lib/components/merchant/AiWriter.svelte';
	import { SEO, type AiDraft } from '$lib/ai/writer';
	import {
		combinations,
		comboKey,
		LIMITS,
		type ProductDraft,
		type ProductErrors,
		type VariantDraft
	} from '$lib/commerce/product-input';
	import { formatGstRate, GST_RATES_BP, taxCodeKind } from '$lib/tenant/gst';
	import { hsnItemName, hsnItemsFor, suggestGstRate } from '$lib/tenant/hsn-rates';
	import { parseRupees } from '$lib/money';
	import { slugify } from '$lib/tenant/host';

	let {
		initial,
		errors = {},
		categories,
		pricesIncludeGst,
		isNew,
		storeName,
		ai = null,
		productId = null,
		hasPhoto = false,
		hsn = { rates: {}, byCategory: {} },
		featured = null,
		afterCreate
	}: {
		initial: ProductDraft;
		errors?: ProductErrors;
		categories: { id: string; name: string }[];
		pricesIncludeGst: boolean;
		isNew: boolean;
		storeName: string;
		/** AI drafts left this month; null when the AI writer is not available. */
		ai?: { left: number } | null;
		productId?: string | null;
		hasPhoto?: boolean;
		/** The rate this store already uses for each HSN/SAC code, and the codes in each category. */
		hsn?: { rates: Record<string, number>; byCategory: Record<string, string[]> };
		/** On the home page's Featured products; null hides the tick (Catalog staff). */
		featured?: boolean | null;
		/** A new product was saved: upload what goes with it, and say what to add to the address. */
		afterCreate?: (id: string) => Promise<string>;
	} = $props();

	// Categories added here join the list at once; the form is not left for it.
	let added = $state<{ id: string; name: string }[]>([]);
	const allCategories = $derived([
		...categories,
		...added.filter((a) => !categories.some((c) => c.id === a.id))
	]);

	// The form owns its values after the first render.
	const start = untrack(() => initial);
	let name = $state(start.name);
	let slug = $state(start.slug);
	let slugTouched = $state(untrack(() => !isNew) || !!start.slug);
	let status = $state(start.status || 'draft');
	// One tick for visibility: on sale, or kept as a draft (an archived product stays archived).
	let visible = $state(start.status === 'active');
	const hiddenStatus = start.status === 'archived' ? 'archived' : 'draft';
	$effect(() => {
		status = visible ? 'active' : hiddenStatus;
	});
	let isFeatured = $state(untrack(() => featured ?? false));
	let categoryId = $state(start.categoryId);
	let hsnSac = $state(start.hsnSac);
	let gstRateBp = $state(start.gstRateBp);
	let description = $state(start.description);
	let tags = $state(start.tags);
	let seoTitle = $state(start.seoTitle);
	let seoDescription = $state(start.seoDescription);
	let submitting = $state(false);

	// ---- AI writer: drafts land in the fields above, and can be undone. ----
	let aiLeft = $state(untrack(() => ai?.left ?? 0));
	let before: { description: string; seoTitle: string; seoDescription: string } | null = null;
	const aiProduct = () => ({
		productId,
		name,
		description,
		category: allCategories.find((c) => c.id === categoryId)?.name ?? '',
		tags,
		options: $state.snapshot(options)
	});
	function useDraft(d: AiDraft) {
		before = { description, seoTitle, seoDescription };
		if (d.description !== null) description = d.description;
		seoTitle = d.seoTitle;
		seoDescription = d.seoDescription;
	}
	function undoDraft() {
		if (before) ({ description, seoTitle, seoDescription } = before);
		before = null;
	}

	/** What a search engine would show, with the same fallbacks as the storefront. */
	const listing = $derived({
		title: seoTitle.trim() || `${name.trim() || 'Product name'} · ${storeName}`,
		description:
			seoDescription.trim() ||
			description.trim().replace(/\s+/g, ' ').slice(0, SEO.description) ||
			'The start of the description is shown here.'
	});

	type OptionRow = { name: string; valuesText: string };
	let optionRows = $state<OptionRow[]>(
		start.options.map((o) => ({ name: o.name, valuesText: o.values.join(', ') }))
	);

	// Every variant row ever typed, by option combination, so values survive
	// when options are edited and changed back.
	let rows = $state<Record<string, VariantDraft>>(
		Object.fromEntries(start.variants.map((v) => [comboKey(v.optionValues), { ...v }]))
	);

	$effect(() => {
		if (!slugTouched) slug = slugify(name).slice(0, 80);
	});

	const options = $derived(
		optionRows
			.map((o) => ({
				name: o.name.trim(),
				values: [
					...new Set(
						o.valuesText
							.split(',')
							.map((v) => v.trim())
							.filter(Boolean)
					)
				]
			}))
			.filter((o) => o.name && o.values.length)
	);
	const combos = $derived(combinations(options));
	const tooMany = $derived(combos.length > LIMITS.variants);

	// Make sure every combination has a row.
	$effect(() => {
		if (tooMany) return;
		for (const c of combos) {
			const key = comboKey(c);
			if (!untrack(() => rows[key])) {
				const first = untrack(() => Object.values(rows)[0]);
				rows[key] = {
					id: null,
					sku: '',
					optionValues: c,
					price: first?.price ?? '',
					mrp: first?.mrp ?? '',
					stock: '0',
					trackInventory: true
				};
			}
		}
	});

	const variants = $derived(
		tooMany ? [] : combos.map((c) => rows[comboKey(c)]).filter((v): v is VariantDraft => !!v)
	);
	const variantErrors = $derived(errors.variants ?? {});

	function addOption() {
		if (optionRows.length < LIMITS.options) optionRows.push({ name: '', valuesText: '' });
	}

	/** Fill empty SKUs from the product name and option values. */
	function fillSkus() {
		const base =
			slugify(name).toUpperCase().split('-').filter(Boolean).slice(0, 3).join('-') || 'SKU';
		for (const v of variants) {
			if (v.sku) continue;
			const suffix = v.optionValues
				.map((x) => slugify(x).toUpperCase())
				.filter(Boolean)
				.join('-');
			v.sku = (suffix ? `${base}-${suffix}` : base).slice(0, 64);
		}
	}

	let bulk = $state({ price: '', mrp: '', stock: '' });
	function applyBulk() {
		for (const v of variants) {
			if (bulk.price) v.price = bulk.price;
			if (bulk.mrp) v.mrp = bulk.mrp;
			if (bulk.stock) v.stock = bulk.stock;
		}
		bulk = { price: '', mrp: '', stock: '' };
	}

	const gstOptions = GST_RATES_BP.map((bp) => ({ value: String(bp), label: formatGstRate(bp) }));
	const kind = $derived(/^\d{4,8}$/.test(hsnSac) ? taxCodeKind(hsnSac) : null);

	/** The dearest piece before GST: clothing and footwear above ₹2,500 are 18%. */
	const piecePaise = $derived(
		Math.max(
			0,
			...variants.map((v) => {
				const p = parseRupees(v.price) ?? 0;
				return pricesIncludeGst ? Math.round((p * 10000) / 10500) : p;
			})
		)
	);

	/**
	 * The GST rate comes from the HSN/SAC code: the rate the store's other
	 * products with that code use, else the usual rate for the code. Only a
	 * code with no known rate asks for it.
	 */
	const suggestion = $derived.by(() => {
		const code = hsnSac.trim();
		if (!/^\d{4,8}$/.test(code)) return null;
		const usual = suggestGstRate(code, piecePaise);
		const own = hsn.rates[code];
		// Clothing and footwear follow the price, whatever was used before.
		if (own !== undefined && !(usual?.note && /^6[1-4]/.test(code)))
			return { rateBp: own, note: 'The rate your other products with this code use.' };
		return usual
			? { rateBp: usual.rateBp, note: `The rate for this code. ${usual.note ?? ''}`.trim() }
			: null;
	});
	const codeComplete = $derived(/^\d{4,8}$/.test(hsnSac.trim()));
	/** A code we have no rate for: the merchant chooses it. */
	const askRate = $derived(codeComplete && !suggestion);
	let filled = $state(false);
	$effect(() => {
		const s = suggestion;
		if (s) {
			gstRateBp = String(s.rateBp);
			filled = true;
		} else if (untrack(() => filled)) {
			gstRateBp = '';
			filled = false;
		}
	});

	/** HSN codes to pick from: the category's own, then everyday items like this one. */
	const categoryName = $derived(allCategories.find((c) => c.id === categoryId)?.name ?? '');
	const hsnChoices = $derived.by(() => {
		if (!categoryName) return [];
		const own = (hsn.byCategory[categoryId] ?? []).map((code) => ({
			code,
			item: hsnItemName(code)
		}));
		const items = hsnItemsFor(categoryName, 8).filter((i) => !own.some((o) => o.code === i.code));
		return [...own, ...items].slice(0, 8);
	});

	/** The HSN dropdown: only the codes for the chosen category, then Other to type one. */
	const OTHER = 'other';
	const hsnOptions = $derived([
		...hsnChoices.map((c) => ({
			value: c.code,
			label: c.item ? `${c.code} · ${c.item}` : c.code
		})),
		{ value: OTHER, label: 'Other code' }
	]);
	// A saved code that is not among the category's codes is shown typed under Other.
	let hsnPick = $state(untrack(() => (start.hsnSac ? OTHER : '')));
	$effect(() => {
		const codes = hsnChoices.map((c) => c.code);
		const pick = untrack(() => hsnPick);
		const code = untrack(() => hsnSac);
		if (pick === OTHER && code && codes.includes(code)) hsnPick = code;
		else if (pick && pick !== OTHER && !codes.includes(pick)) hsnPick = code ? OTHER : '';
	});
	const gstNote = $derived(
		gstRateBp === ''
			? ''
			: `${pricesIncludeGst ? 'Prices include' : 'GST is added on top:'} ${formatGstRate(Number(gstRateBp))} GST.`
	);

	const cell =
		'h-8 w-full min-w-0 rounded-lg border bg-surface px-2 text-ui text-ink focus:border-brand focus:ring-0';
</script>

<form
	method="POST"
	action="?/save"
	class="space-y-6"
	use:enhance={() => {
		submitting = true;
		return async ({ result, update }) => {
			const created =
				result.type === 'redirect' && afterCreate
					? /\/admin\/products\/([0-9a-f-]{36})/i.exec(result.location)
					: null;
			if (created && result.type === 'redirect') {
				const extra = await afterCreate!(created[1]!);
				await goto(result.location + extra);
			} else await update({ reset: false });
			submitting = false;
		};
	}}
>
	<input type="hidden" name="options" value={JSON.stringify(options)} />
	<input type="hidden" name="variants" value={JSON.stringify(variants)} />

	{#if errors.form}<Alert tone="danger">{errors.form}</Alert>{/if}
	{#if Object.keys(errors).length && !errors.form}
		<Alert tone="danger">Some details need fixing. They are marked below.</Alert>
	{/if}

	<div class="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
		<div class="space-y-6">
			<!-- Details -->
			<section class="card space-y-4 p-5 sm:p-6">
				<h2 class="section-title">Details</h2>
				<TextField
					label="Product name"
					name="name"
					bind:value={name}
					required
					maxlength={120}
					placeholder="Assam black tea"
					error={errors.name}
				/>
				<TextField
					label="URL name"
					name="slug"
					bind:value={slug}
					oninput={() => (slugTouched = true)}
					maxlength={80}
					spellcheck={false}
					autocapitalize="none"
					class="font-mono"
					hint="Part of the product’s web address. Letters, numbers and hyphens."
					error={errors.slug}
				>
					{#snippet prefix()}<span class="font-mono">/products/</span>{/snippet}
				</TextField>
				<TextareaField
					label="Description"
					name="description"
					bind:value={description}
					rows={6}
					maxlength={5000}
					hint="What it is, what it is made of, sizes and care. Plain text."
					error={errors.description}
				/>
				{#if ai}
					<AiWriter
						bind:left={aiLeft}
						product={aiProduct}
						{hasPhoto}
						hasText={!!description.trim()}
						onDraft={useDraft}
						onUndo={undoDraft}
					/>
				{/if}
			</section>

			<!-- Options and variants -->
			<section class="card overflow-hidden">
				<div class="space-y-4 p-5 sm:p-6">
					<div class="flex flex-wrap items-start justify-between gap-3">
						<div>
							<h2 class="section-title">Variants</h2>
							<p class="section-sub mt-1">
								Add options such as Size or Colour if the product comes in more than one version.
							</p>
						</div>
						{#if optionRows.length < LIMITS.options}
							<Button variant="secondary" size="sm" icon="add" onclick={addOption}>
								Add option
							</Button>
						{/if}
					</div>

					{#each optionRows as o, i (i)}
						<div class="grid items-end gap-2 sm:grid-cols-[11rem_1fr_auto]">
							<TextField
								label="Option {i + 1}"
								name="option-name-{i}"
								bind:value={o.name}
								placeholder="Size"
								maxlength={30}
							/>
							<TextField
								label="Values, separated by commas"
								name="option-values-{i}"
								bind:value={o.valuesText}
								placeholder="250 g, 500 g, 1 kg"
							/>
							<Button
								variant="ghost"
								icon="delete"
								aria-label="Remove option {i + 1}"
								title="Remove option"
								onclick={() => optionRows.splice(i, 1)}
							/>
						</div>
					{/each}
					{#if errors.options}<p class="text-xs text-danger-strong">{errors.options}</p>{/if}
					{#if tooMany}
						<Alert tone="warning">
							These options make {combos.length} variants. The limit is {LIMITS.variants}. Remove
							some values.
						</Alert>
					{/if}
				</div>

				{#if variants.length > 1}
					<div
						class="flex flex-wrap items-end gap-2 border-t border-line bg-surface-2 px-5 py-3 sm:px-6"
					>
						<p class="mr-auto self-center text-xs font-medium text-ink-soft">
							Set for all {variants.length} variants
						</p>
						<input
							class="{cell} w-24! border-line-2"
							placeholder="Price"
							inputmode="decimal"
							aria-label="Price for all"
							bind:value={bulk.price}
						/>
						<input
							class="{cell} w-24! border-line-2"
							placeholder="MRP"
							inputmode="decimal"
							aria-label="MRP for all"
							bind:value={bulk.mrp}
						/>
						<input
							class="{cell} w-20! border-line-2"
							placeholder="Stock"
							inputmode="numeric"
							aria-label="Stock for all"
							bind:value={bulk.stock}
						/>
						<Button variant="secondary" size="sm" onclick={applyBulk}>Apply</Button>
					</div>
				{/if}

				{#if variants.length}
					<div class="overflow-x-auto border-t border-line">
						<table class="w-full text-left">
							<thead>
								<tr class="bg-surface-2">
									{#each [options.length ? 'Variant' : '', 'SKU', 'Price ₹', 'MRP ₹', 'Stock', ''] as h, i (i)}
										<th
											scope="col"
											class="px-3 py-2 text-2xs font-semibold tracking-[0.05em] whitespace-nowrap text-ink-mute uppercase"
										>
											{h}
										</th>
									{/each}
								</tr>
							</thead>
							<tbody class="divide-y divide-line">
								{#each variants as v, i (comboKey(v.optionValues))}
									{@const e = variantErrors[i] ?? {}}
									<tr class="align-top">
										<td class="px-3 py-2 text-ui font-medium whitespace-nowrap text-ink">
											{#if v.optionValues.length}{v.optionValues.join(' / ')}{:else}<span
													class="text-ink-mute"
												>
													Default
												</span>{/if}
											{#if e.row}<p class="text-xs font-normal text-danger-strong">{e.row}</p>{/if}
										</td>
										<td class="min-w-36 px-3 py-2">
											<input
												class="{cell} font-mono {e.sku ? 'border-danger' : 'border-line-2'}"
												aria-label="SKU"
												bind:value={v.sku}
												maxlength={64}
												spellcheck="false"
											/>
											{#if e.sku}<p class="mt-1 text-xs text-danger-strong">{e.sku}</p>{/if}
										</td>
										<td class="min-w-24 px-3 py-2">
											<input
												class="{cell} tabular-nums {e.price ? 'border-danger' : 'border-line-2'}"
												aria-label="Price in rupees"
												inputmode="decimal"
												bind:value={v.price}
												placeholder="0"
											/>
											{#if e.price}<p class="mt-1 text-xs text-danger-strong">{e.price}</p>{/if}
										</td>
										<td class="min-w-24 px-3 py-2">
											<input
												class="{cell} tabular-nums {e.mrp ? 'border-danger' : 'border-line-2'}"
												aria-label="MRP in rupees (optional)"
												inputmode="decimal"
												bind:value={v.mrp}
												placeholder="Optional"
											/>
											{#if e.mrp}<p class="mt-1 text-xs text-danger-strong">{e.mrp}</p>{/if}
										</td>
										<td class="min-w-20 px-3 py-2">
											{#if v.trackInventory}
												<input
													class="{cell} tabular-nums {e.stock ? 'border-danger' : 'border-line-2'}"
													aria-label="Stock"
													inputmode="numeric"
													bind:value={v.stock}
												/>
												{#if e.stock}<p class="mt-1 text-xs text-danger-strong">{e.stock}</p>{/if}
											{:else}
												<span class="inline-flex h-8 items-center text-xs text-ink-mute">
													Always available
												</span>
											{/if}
										</td>
										<td class="px-3 py-2">
											<label
												class="inline-flex h-8 items-center gap-1.5 text-xs whitespace-nowrap text-ink-mute"
												title="Count stock for this variant"
											>
												<input
													type="checkbox"
													class="rounded accent-brand"
													bind:checked={v.trackInventory}
												/> Track
											</label>
										</td>
									</tr>
								{/each}
							</tbody>
						</table>
					</div>
					<div
						class="flex flex-wrap items-center justify-between gap-2 border-t border-line px-5 py-3 sm:px-6"
					>
						<p class="text-xs text-ink-mute">
							{gstNote || 'Prices are per unit, in rupees.'} MRP is optional and shown struck through.
						</p>
						<Button variant="ghost" size="sm" icon="auto_fix_high" onclick={fillSkus}>
							Fill empty SKUs
						</Button>
					</div>
				{/if}
			</section>

			<!-- Search engines -->
			<section class="card space-y-4 p-5 sm:p-6">
				<div class="flex flex-wrap items-start justify-between gap-3">
					<div>
						<h2 class="section-title">Search engines</h2>
						<p class="section-sub mt-1">
							How this product can look on Google. Leave both empty to use the name and description.
						</p>
					</div>
					{#if ai && description.trim()}
						<AiWriter
							kind="search"
							bind:left={aiLeft}
							product={aiProduct}
							hasText={!!seoTitle}
							onDraft={useDraft}
							onUndo={undoDraft}
						/>
					{/if}
				</div>
				<div class="rounded-xl border border-line bg-surface-2 px-4 py-3" aria-hidden="true">
					<p class="truncate text-xs text-ink-mute">{storeName} › products › {slug || '…'}</p>
					<p class="mt-0.5 truncate text-base font-medium text-info">{listing.title}</p>
					<p class="mt-0.5 line-clamp-2 text-xs leading-relaxed text-ink-soft">
						{listing.description}
					</p>
				</div>
				<TextField
					label="Search title"
					name="seoTitle"
					bind:value={seoTitle}
					maxlength={SEO.titleMax}
					placeholder={listing.title}
					hint="{seoTitle.length} characters. About {SEO.title} fit."
					error={errors.seoTitle}
				/>
				<TextareaField
					label="Search description"
					name="seoDescription"
					bind:value={seoDescription}
					rows={3}
					maxlength={SEO.descriptionMax}
					hint="{seoDescription.length} characters. About {SEO.description} fit."
					error={errors.seoDescription}
				/>
			</section>
		</div>

		<!-- Side column -->
		<div class="space-y-6 lg:sticky lg:top-20">
			<section class="card space-y-3 p-5">
				<h2 class="section-title">Visibility</h2>
				<input type="hidden" name="status" value={status} />
				<label class="flex items-start gap-2 text-ui text-ink">
					<input type="checkbox" bind:checked={visible} class="mt-0.5 rounded border-line-2" />
					<span>
						Show in store
						<span class="block text-xs text-ink-mute">
							{visible
								? 'On sale when your store is live.'
								: start.status === 'archived'
									? 'Archived: hidden, kept for records.'
									: 'Draft: only you can see it.'}
						</span>
					</span>
				</label>
				{#if featured !== null}
					<input type="hidden" name="featuredShown" value="1" />
					<label class="flex items-start gap-2 text-ui text-ink">
						<input
							type="checkbox"
							name="featured"
							bind:checked={isFeatured}
							class="mt-0.5 rounded border-line-2"
						/>
						<span>
							Featured product
							<span class="block text-xs text-ink-mute">
								Shown in Featured products on your home page.
							</span>
						</span>
					</label>
				{/if}
				{#if errors.status}<p class="text-xs text-danger-strong">{errors.status}</p>{/if}
			</section>

			<section class="card space-y-4 p-5">
				<h2 class="section-title">Organise</h2>
				<SelectField
					label="Category"
					name="categoryId"
					bind:value={categoryId}
					options={[
						{ value: '', label: 'No category' },
						...allCategories.map((c) => ({ value: c.id, label: c.name }))
					]}
					error={errors.categoryId}
				/>
				<NewCategory
					onadd={(c) => {
						added.push(c);
						categoryId = c.id;
					}}
				/>
				<TextField
					label="Tags"
					name="tags"
					bind:value={tags}
					placeholder="organic, gift, bestseller"
					hint="Separate with commas. Used for search."
					error={errors.tags}
				/>
				<TextField
					label="Minimum order quantity"
					name="moq"
					value={start.moq || '1'}
					type="number"
					min={1}
					max={100000}
					step={1}
					class="tabular-nums"
					hint="Smallest quantity a customer can buy of each variant."
					error={errors.moq}
				/>
			</section>

			<section class="card space-y-4 p-5">
				<h2 class="section-title">GST</h2>
				<input type="hidden" name="hsnSac" value={hsnSac} />
				<SelectField
					label="HSN or SAC code"
					name="hsnPick"
					bind:value={hsnPick}
					options={hsnOptions}
					placeholder={categoryName ? 'Choose the item' : 'Choose a category first'}
					required
					onchange={() => {
						if (hsnPick !== OTHER) hsnSac = hsnPick;
						else if (hsnChoices.some((c) => c.code === hsnSac)) hsnSac = '';
					}}
					hint={hsnPick === OTHER
						? undefined
						: !categoryName
							? 'Codes are suggested from the category. Or pick Other to type one.'
							: hsnChoices.length
								? `Codes for ${categoryName}. Pick Other to type an exact code.`
								: `No codes suggested for ${categoryName}. Pick Other to type it.`}
					error={hsnPick === OTHER ? undefined : errors.hsnSac}
				/>
				{#if hsnPick === OTHER}
					<TextField
						label="Code"
						name="hsnOther"
						bind:value={hsnSac}
						required
						inputmode="numeric"
						maxlength={8}
						class="font-mono tabular-nums"
						hint={kind === 'SAC'
							? 'SAC code: a service.'
							: kind === 'HSN'
								? 'HSN code: goods.'
								: '4, 6 or 8 digits for goods (HSN), 6 for services (SAC).'}
						error={errors.hsnSac}
					/>
				{/if}
				{#if askRate}
					<SelectField
						label="GST rate"
						name="gstRateBp"
						bind:value={gstRateBp}
						options={gstOptions}
						placeholder="Choose a rate"
						required
						hint="We do not know the rate for this code. Check it with your CA."
						error={errors.gstRateBp}
					/>
				{:else}
					<input type="hidden" name="gstRateBp" value={gstRateBp} />
					<div>
						<p class="text-ui font-medium text-ink-soft">GST rate</p>
						<p class="mt-1 text-lg font-semibold text-ink tabular-nums">
							{gstRateBp === '' ? '—' : formatGstRate(Number(gstRateBp))}
						</p>
						<p class="mt-0.5 text-xs text-ink-mute">
							{suggestion ? suggestion.note : 'Fills in from the HSN or SAC code.'}
						</p>
						{#if errors.gstRateBp}
							<p class="mt-1 text-xs text-danger-strong">{errors.gstRateBp}</p>
						{/if}
					</div>
				{/if}
			</section>
		</div>
	</div>

	<div
		class="sticky bottom-0 z-10 -mx-4 flex flex-wrap items-center justify-end gap-2 border-t border-line bg-canvas/90 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6"
	>
		<Button href="/admin/products" variant="secondary">Cancel</Button>
		<Button type="submit" icon="check" loading={submitting} disabled={tooMany}>
			{isNew ? 'Save product' : 'Save changes'}
		</Button>
	</div>
</form>
