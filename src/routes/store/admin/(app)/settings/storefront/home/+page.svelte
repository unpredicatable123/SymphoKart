<script lang="ts">
	import { enhance } from '$app/forms';
	import Alert from '$lib/components/Alert.svelte';
	import Notify from '$lib/components/Notify.svelte';
	import Badge from '$lib/components/Badge.svelte';
	import Button from '$lib/components/Button.svelte';
	import Icon from '$lib/components/Icon.svelte';
	import PageHeader from '$lib/components/PageHeader.svelte';
	import TextField from '$lib/components/TextField.svelte';
	import TextareaField from '$lib/components/TextareaField.svelte';
	import { ACCEPTED_IMAGE_TYPES } from '$lib/commerce/images';
	import SelectField from '$lib/components/SelectField.svelte';
	import { LIMITS, MAX_FEATURED, SECTION_INFO, type HomeSection } from '$lib/storefront/home';
	import { MAX_SLIDES, SLIDE_LIMITS, parseSlideLink } from '$lib/storefront/slides';

	let { data, form } = $props();

	// Slides: which one is open for editing ('new' for the add form).
	let editing = $state<string | null>(null);
	const linkOptions = $derived([
		{ value: 'all', label: 'All products' },
		{ value: 'sale', label: 'Products on sale' },
		...data.targets.categories.map((c) => ({
			value: `category:${c.id}`,
			label: `Category: ${c.name}`
		})),
		...data.targets.products.map((p) => ({ value: `product:${p.id}`, label: `Product: ${p.name}` }))
	]);
	function linkLabel(raw: string) {
		const l = parseSlideLink(raw);
		if (l.kind === 'sale') return 'Products on sale';
		if (l.kind === 'category')
			return data.targets.categories.find((c) => c.id === l.id)?.name ?? 'All products';
		if (l.kind === 'product')
			return data.targets.products.find((p) => p.id === l.id)?.name ?? 'All products';
		return 'All products';
	}

	// svelte-ignore state_referenced_locally
	let sections = $state<HomeSection[]>(structuredClone(data.home.content.sections));
	// svelte-ignore state_referenced_locally
	let featured = $state<string[]>(
		data.home.content.sections.find((s) => s.type === 'featured')?.productIds ?? []
	);
	let search = $state('');
	let busy = $state<string | null>(null);

	const byId = $derived(new Map(data.products.map((p) => [p.id, p])));
	const matches = $derived(
		data.products
			.filter((p) => !featured.includes(p.id))
			.filter((p) => !search || p.name.toLowerCase().includes(search.toLowerCase()))
			.slice(0, 8)
	);

	function move(i: number, by: number) {
		const j = i + by;
		if (j < 0 || j >= sections.length) return;
		[sections[i], sections[j]] = [sections[j]!, sections[i]!];
	}
	function moveFeatured(i: number, by: number) {
		const j = i + by;
		if (j < 0 || j >= featured.length) return;
		[featured[i], featured[j]] = [featured[j]!, featured[i]!];
	}
</script>

<svelte:head><title>Home page · {data.store.name}</title></svelte:head>

<div class="mx-auto max-w-4xl space-y-6">
	<PageHeader
		title="Home page"
		description="Choose what customers see first: banner slides, your headline and the sections below them."
	>
		{#snippet actions()}
			<Button href="/admin/settings/storefront" variant="ghost" icon="arrow_back">
				Storefront
			</Button>
			<Button
				href={data.store.status === 'live' ? '/' : '/admin/preview'}
				variant="secondary"
				trailingIcon="open_in_new"
				target="_blank"
				rel="noopener"
				data-sveltekit-reload
			>
				{data.store.status === 'live' ? 'View store' : 'Preview'}
			</Button>
		{/snippet}
	</PageHeader>

	<Notify
		on={form}
		message={form && 'saved' in form
			? 'Home page saved. Customers see the changes straight away.'
			: form && 'slideSaved' in form
				? 'Slides saved.'
				: null}
	/>
	{#if form && 'errors' in form}
		<Alert tone="danger">
			{#each form.errors as e (e)}<p>{e}</p>{/each}
		</Alert>
	{/if}

	<!-- Banner slides: each slide is its own form, because it uploads a photo -->
	<section class="card p-5 sm:p-6">
		<div class="flex flex-wrap items-start justify-between gap-3">
			<div class="max-w-2xl">
				<h2 class="section-title">Banner slides</h2>
				<p class="section-sub">
					Up to {MAX_SLIDES} photos that slide across the top of your home page, each with its own words
					and button. Without slides, your store makes a slider from your banner photo, products on sale
					and categories.
				</p>
			</div>
			<Badge tone={data.slides.length ? 'success' : 'neutral'}>
				{data.slides.length} / {MAX_SLIDES}
			</Badge>
		</div>

		{#if data.slides.length}
			<ol class="mt-5 space-y-3">
				{#each data.slides as s, i (s.id)}
					<li class="rounded-xl border border-line">
						<div class="flex flex-wrap items-center gap-4 p-3">
							<span class="w-5 text-center text-ui font-semibold text-ink-mute tabular-nums">
								{i + 1}
							</span>
							<img
								src={s.image}
								alt=""
								class="aspect-[16/7] w-36 rounded-lg border border-line object-cover"
							/>
							<div class="min-w-0 flex-1">
								<p class="truncate text-sm font-semibold text-ink">
									{s.title || 'Photo only (no headline)'}
								</p>
								{#if s.subtitle}
									<p class="truncate text-ui text-ink-mute">{s.subtitle}</p>
								{/if}
								<p class="mt-1 flex items-center gap-1 text-ui text-ink-soft">
									<Icon name="link" size={14} />
									{s.buttonLabel || 'Shop now'} → {linkLabel(s.link)}
								</p>
							</div>
							<div class="flex items-center gap-1">
								{#each [{ dir: 'up', icon: 'arrow_upward', off: i === 0, label: 'Move up' }, { dir: 'down', icon: 'arrow_downward', off: i === data.slides.length - 1, label: 'Move down' }] as m (m.dir)}
									<form method="POST" action="?/slideMove" use:enhance>
										<input type="hidden" name="id" value={s.id} />
										<input type="hidden" name="dir" value={m.dir} />
										<button
											type="submit"
											class="grid size-8 place-items-center rounded-lg text-ink-mute hover:bg-surface-2 hover:text-ink disabled:opacity-30"
											disabled={m.off}
											aria-label="{m.label}: slide {i + 1}"
										>
											<Icon name={m.icon} size={17} />
										</button>
									</form>
								{/each}
								<Button
									variant="ghost"
									size="sm"
									icon="edit"
									onclick={() => (editing = editing === s.id ? null : s.id)}
								>
									Edit
								</Button>
								<form
									method="POST"
									action="?/slideDelete"
									use:enhance
									onsubmit={(e) => {
										if (!confirm('Delete this slide? Its photo is removed too.'))
											e.preventDefault();
									}}
								>
									<input type="hidden" name="id" value={s.id} />
									<Button type="submit" variant="ghost" size="sm" icon="delete">Delete</Button>
								</form>
							</div>
						</div>
						{#if editing === s.id}
							<div class="border-t border-line p-4">{@render slideForm(s)}</div>
						{/if}
					</li>
				{/each}
			</ol>
		{/if}

		{#if editing === 'new'}
			<div class="mt-5 rounded-xl border border-line p-4">{@render slideForm(null)}</div>
		{:else if data.slides.length < MAX_SLIDES}
			<div class="mt-5">
				<Button variant="secondary" icon="add" onclick={() => (editing = 'new')}>Add slide</Button>
			</div>
		{/if}
	</section>

	{#snippet slideForm(s: (typeof data.slides)[number] | null)}
		<form
			method="POST"
			action={s ? '?/slideUpdate' : '?/slideAdd'}
			enctype="multipart/form-data"
			class="space-y-4"
			use:enhance={() => {
				busy = 'slide';
				return async ({ result, update }) => {
					await update();
					busy = null;
					if (result.type === 'success') editing = null;
				};
			}}
		>
			{#if s}<input type="hidden" name="id" value={s.id} />{/if}
			{#if form && 'slideError' in form && form.slideId === (s?.id ?? 'new')}
				<Alert tone="danger">{form.slideError}</Alert>
			{/if}
			<div class="flex flex-col gap-1.5">
				<label for="slide-image-{s?.id ?? 'new'}" class="text-ui font-medium text-ink-soft">
					{s ? 'Replace photo (optional)' : 'Photo'}
				</label>
				<input
					id="slide-image-{s?.id ?? 'new'}"
					type="file"
					name="image"
					accept={ACCEPTED_IMAGE_TYPES}
					required={!s}
					class="block w-full text-sm text-ink-soft file:mr-3 file:rounded-lg file:border file:border-line-2 file:bg-surface file:px-3 file:py-2 file:text-ui file:font-semibold file:text-ink"
				/>
				<p class="text-ui text-ink-mute">
					A wide photo, at least 1920 × 900. JPEG, PNG or WebP, up to 4 MB. Phones show the middle
					of the photo, so keep the important part centred.
				</p>
			</div>
			<div class="grid gap-4 sm:grid-cols-2">
				<TextField
					label="Headline (optional)"
					name="title"
					value={s?.title ?? ''}
					maxlength={SLIDE_LIMITS.title}
					hint="Leave empty if the words are already in the photo."
				/>
				<TextField
					label="Button"
					name="buttonLabel"
					value={s?.buttonLabel ?? ''}
					placeholder="Shop now"
					maxlength={SLIDE_LIMITS.buttonLabel}
				/>
			</div>
			<TextField
				label="Line under the headline (optional)"
				name="subtitle"
				value={s?.subtitle ?? ''}
				maxlength={SLIDE_LIMITS.subtitle}
			/>
			<SelectField
				label="Button goes to"
				name="link"
				value={s?.link ?? 'all'}
				options={linkOptions}
			/>
			<div class="flex gap-2">
				<Button type="submit" loading={busy === 'slide'}>{s ? 'Save slide' : 'Add slide'}</Button>
				<Button variant="ghost" onclick={() => (editing = null)}>Cancel</Button>
			</div>
		</form>
	{/snippet}

	<!-- Banner photo: its own form, because it uploads a file -->
	<section class="card p-5 sm:p-6">
		<h2 class="section-title">Banner photo</h2>
		<p class="section-sub">
			Optional. A wide photo works best (at least 1600 × 900). JPEG, PNG or WebP, up to 4 MB.
		</p>
		{#if form && 'heroError' in form}
			<div class="mt-3"><Alert tone="danger">{form.heroError}</Alert></div>
		{/if}
		<div class="mt-4 flex flex-wrap items-center gap-4">
			{#if data.home.heroImageUrl}
				<img
					src={data.home.heroImageUrl}
					alt="Current banner"
					class="aspect-video w-56 rounded-xl border border-line object-cover"
				/>
			{:else}
				<div
					class="grid aspect-video w-56 place-items-center rounded-xl border border-dashed border-line-2 text-ink-faint"
				>
					<Icon name="image" size={28} />
				</div>
			{/if}
			<div class="flex flex-wrap gap-2">
				<form
					method="POST"
					action="?/heroUpload"
					enctype="multipart/form-data"
					use:enhance={() => {
						busy = 'hero';
						return async ({ update }) => {
							await update();
							busy = null;
						};
					}}
				>
					<label
						class="interactive inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-line-2 bg-surface px-3.5 text-ui font-semibold text-ink hover:border-ink-faint"
					>
						<Icon
							name={busy === 'hero' ? 'progress_activity' : 'upload'}
							size={16}
							class={busy === 'hero' ? 'animate-spin' : ''}
						/>
						{data.home.heroImageUrl ? 'Replace photo' : 'Upload photo'}
						<input
							type="file"
							name="image"
							accept={ACCEPTED_IMAGE_TYPES}
							class="sr-only"
							onchange={(e) => e.currentTarget.form?.requestSubmit()}
						/>
					</label>
				</form>
				{#if data.home.heroImageUrl}
					<form method="POST" action="?/heroRemove" use:enhance>
						<Button type="submit" variant="ghost">Remove</Button>
					</form>
				{/if}
			</div>
		</div>
	</section>

	<form
		method="POST"
		action="?/save"
		class="space-y-6"
		use:enhance={() => {
			busy = 'save';
			return async ({ update }) => {
				await update({ reset: false });
				busy = null;
			};
		}}
	>
		<section class="card p-5 sm:p-6">
			<h2 class="section-title">Headline</h2>
			<p class="section-sub">Leave a field empty to use your theme's wording.</p>
			<div class="mt-4 grid gap-4">
				<TextField
					label="Heading"
					name="heroTitle"
					maxlength={LIMITS.heroTitle}
					placeholder={data.store.name}
					value={data.home.content.heroTitle ?? ''}
				/>
				<TextField
					label="Text below it"
					name="heroSubtitle"
					maxlength={LIMITS.heroSubtitle}
					placeholder="Fresh Assam tea, packed the day you order."
					value={data.home.content.heroSubtitle ?? ''}
				/>
				<div class="grid gap-4 sm:grid-cols-2">
					<TextField
						label="Button"
						name="heroButton"
						maxlength={LIMITS.heroButton}
						placeholder="Shop now"
						value={data.home.content.heroButton ?? ''}
					/>
					<TextField
						label="Announcement bar"
						name="announcement"
						maxlength={LIMITS.announcement}
						placeholder="Free delivery over ₹999"
						hint="Shown at the top of every page. Empty for none."
						value={data.home.content.announcement ?? ''}
					/>
				</div>
			</div>
		</section>

		<section class="card overflow-hidden">
			<div class="p-5 sm:p-6">
				<h2 class="section-title">Sections</h2>
				<p class="section-sub">Switch sections on, rename them and set their order.</p>
			</div>
			<ol class="divide-y divide-line border-t border-line">
				{#each sections as s, i (s.type)}
					{@const info = SECTION_INFO[s.type]}
					<li class="px-5 py-4 sm:px-6">
						<input type="hidden" name="order" value={s.type} />
						<div class="flex flex-wrap items-center gap-3">
							<label class="flex min-w-0 flex-1 items-center gap-3">
								<input
									type="checkbox"
									name="enabled_{s.type}"
									bind:checked={s.enabled}
									class="rounded border-line-2"
								/>
								<span class="min-w-0">
									<span class="block text-ui font-semibold text-ink">{info.label}</span>
									<span class="block text-xs text-ink-mute">{info.hint}</span>
								</span>
							</label>
							<div class="flex items-center gap-1">
								<button
									type="button"
									class="interactive grid size-8 place-items-center rounded-lg text-ink-mute hover:bg-surface-2 hover:text-ink disabled:opacity-30"
									aria-label="Move {info.label} up"
									disabled={i === 0}
									onclick={() => move(i, -1)}
								>
									<Icon name="arrow_upward" size={18} />
								</button>
								<button
									type="button"
									class="interactive grid size-8 place-items-center rounded-lg text-ink-mute hover:bg-surface-2 hover:text-ink disabled:opacity-30"
									aria-label="Move {info.label} down"
									disabled={i === sections.length - 1}
									onclick={() => move(i, 1)}
								>
									<Icon name="arrow_downward" size={18} />
								</button>
							</div>
						</div>

						<!-- Hidden, not removed, when off: its content is still saved. -->
						<div class="mt-3 space-y-3 pl-7 {s.enabled ? '' : 'hidden'}">
							<TextField
								label="Title on the page"
								name="title_{s.type}"
								maxlength={LIMITS.title}
								bind:value={s.title}
							/>

							{#if s.type === 'featured'}
								{#each featured as id (id)}<input type="hidden" name="featured" value={id} />{/each}
								<div>
									<p class="text-ui font-medium text-ink-soft">
										Products <span class="text-ink-mute">
											({featured.length} of {MAX_FEATURED})
										</span>
									</p>
									{#if featured.length}
										<ul class="mt-2 divide-y divide-line rounded-xl border border-line">
											{#each featured as id, fi (id)}
												{@const p = byId.get(id)}
												<li class="flex items-center gap-3 px-3 py-2">
													{#if p?.image}
														<img src={p.image} alt="" class="size-9 rounded-md object-cover" />
													{:else}
														<span
															class="grid size-9 place-items-center rounded-md bg-surface-2 text-ink-faint"
														>
															<Icon name="image" size={16} />
														</span>
													{/if}
													<span class="min-w-0 flex-1 truncate text-ui text-ink">
														{p?.name ?? 'Product no longer available'}
														{#if p && p.status !== 'active'}<Badge tone="neutral">
																Draft, hidden
															</Badge>{/if}
													</span>
													<button
														type="button"
														class="interactive grid size-7 place-items-center rounded-md text-ink-mute hover:bg-surface-2 disabled:opacity-30"
														aria-label="Move up"
														disabled={fi === 0}
														onclick={() => moveFeatured(fi, -1)}
													>
														<Icon name="arrow_upward" size={16} />
													</button>
													<button
														type="button"
														class="interactive grid size-7 place-items-center rounded-md text-ink-mute hover:bg-surface-2 disabled:opacity-30"
														aria-label="Move down"
														disabled={fi === featured.length - 1}
														onclick={() => moveFeatured(fi, 1)}
													>
														<Icon name="arrow_downward" size={16} />
													</button>
													<button
														type="button"
														class="interactive grid size-7 place-items-center rounded-md text-ink-mute hover:bg-surface-2"
														aria-label="Remove {p?.name ?? 'product'}"
														onclick={() => (featured = featured.filter((x) => x !== id))}
													>
														<Icon name="close" size={16} />
													</button>
												</li>
											{/each}
										</ul>
									{/if}
									{#if featured.length < MAX_FEATURED}
										<input
											type="search"
											placeholder="Search your products to add"
											aria-label="Search products to feature"
											bind:value={search}
											class="mt-2 h-9 w-full rounded-xl border border-line-2 bg-surface px-3 text-ui text-ink focus:border-brand focus:ring-0"
										/>
										{#if matches.length}
											<ul class="mt-1 rounded-xl border border-line">
												{#each matches as p (p.id)}
													<li>
														<button
															type="button"
															class="interactive flex w-full items-center gap-3 px-3 py-2 text-left text-ui text-ink hover:bg-surface-2"
															onclick={() => {
																featured = [...featured, p.id];
																search = '';
															}}
														>
															<Icon name="add" size={16} class="text-ink-mute" />
															<span class="truncate">{p.name}</span>
															{#if p.status !== 'active'}<Badge tone="neutral">Draft</Badge>{/if}
														</button>
													</li>
												{/each}
											</ul>
										{:else if !data.products.length}
											<p class="mt-2 text-xs text-ink-mute">Add products first.</p>
										{/if}
									{/if}
								</div>
							{:else if s.type === 'about'}
								<TextareaField
									label="Text"
									name="about_body"
									rows={5}
									maxlength={LIMITS.body}
									hint="Who you are, what you sell, where you ship. Leave a blank line between paragraphs."
									bind:value={s.body}
								/>
							{/if}
						</div>
					</li>
				{/each}
			</ol>
		</section>

		<div class="flex justify-end">
			<Button type="submit" icon="check" loading={busy === 'save'}>Save home page</Button>
		</div>
	</form>
</div>
