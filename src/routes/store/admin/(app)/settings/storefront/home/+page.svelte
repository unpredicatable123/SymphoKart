<script lang="ts">
	import { enhance } from '$app/forms';
	import Alert from '$lib/components/Alert.svelte';
	import Badge from '$lib/components/Badge.svelte';
	import Button from '$lib/components/Button.svelte';
	import Icon from '$lib/components/Icon.svelte';
	import PageHeader from '$lib/components/PageHeader.svelte';
	import TextField from '$lib/components/TextField.svelte';
	import TextareaField from '$lib/components/TextareaField.svelte';
	import { ACCEPTED_IMAGE_TYPES } from '$lib/commerce/images';
	import { LIMITS, MAX_FEATURED, SECTION_INFO, type HomeSection } from '$lib/storefront/home';

	let { data, form } = $props();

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
		description="Choose what customers see first: your headline, a banner photo and the sections below it."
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

	{#if form && 'saved' in form}
		<Alert tone="success">Home page saved. Customers see the changes straight away.</Alert>
	{:else if form && 'errors' in form}
		<Alert tone="danger">
			{#each form.errors as e (e)}<p>{e}</p>{/each}
		</Alert>
	{/if}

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
