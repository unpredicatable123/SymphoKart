<script lang="ts">
	import { enhance } from '$app/forms';
	import Alert from '$lib/components/Alert.svelte';
	import Notify from '$lib/components/Notify.svelte';
	import Badge from '$lib/components/Badge.svelte';
	import Button from '$lib/components/Button.svelte';
	import Icon from '$lib/components/Icon.svelte';
	import PageHeader from '$lib/components/PageHeader.svelte';
	import TextField from '$lib/components/TextField.svelte';
	import StoreBrand from '$lib/components/storefront/StoreBrand.svelte';
	import { ACCEPTED_IMAGE_TYPES, MAX_IMAGE_BYTES } from '$lib/commerce/images';
	import ThemePoster from '$lib/components/storefront/ThemePoster.svelte';
	import { THEMES, getTheme, lightThemeStyle } from '$lib/storefront/themes';

	let { data, form } = $props();
	const c = $derived(data.checklist);
	const live = $derived(data.store.status === 'live');
	const suspended = $derived(data.store.status === 'suspended');
	const errors = $derived<Record<string, string | undefined>>(
		form && 'errors' in form ? (form.errors as Record<string, string>) : {}
	);
	const values = $derived(form && 'values' in form ? form.values : null);

	// svelte-ignore state_referenced_locally
	let theme = $state(data.settings.theme);
	/** Volt's header is a dark bar, so its logo sits on a white plate. */
	const darkHeader = $derived(theme === 'volt');
	let busy = $state(false);

	let logoBusy = $state(false);
	// svelte-ignore state_referenced_locally
	let logoWithName = $state(data.logo.withName);
	/** Said before uploading: the server cannot answer a request over its size limit. */
	let logoTooBig = $state(false);
	const logoError = $derived(
		logoTooBig
			? 'That logo is larger than 4 MB. Choose a smaller file.'
			: form && 'logoError' in form
				? form.logoError
				: null
	);
	function pickLogo(e: Event & { currentTarget: HTMLInputElement }) {
		const input = e.currentTarget;
		logoTooBig = (input.files?.[0]?.size ?? 0) > MAX_IMAGE_BYTES;
		if (logoTooBig) input.value = '';
		else if (input.files?.length) input.form?.requestSubmit();
	}

	const steps = $derived([
		{ done: c.business, label: 'Business details and GSTIN', href: '/admin/settings/business' },
		{ done: c.product, label: 'At least one active product', href: '/admin/products' },
		{ done: c.payments, label: 'Razorpay connected', href: '/admin/settings/payments' }
	]);
</script>

<svelte:head>
	{#each THEMES as t (t.id)}<link rel="stylesheet" href={t.font.href} />{/each}<title
		>Storefront · {data.store.name}</title
	>
</svelte:head>

<div class="mx-auto max-w-4xl space-y-6">
	<PageHeader
		title="Storefront"
		description="Choose how your store looks, set delivery charges and open it to customers."
	>
		{#snippet actions()}
			<Button
				href={live ? '/' : '/admin/preview'}
				variant="secondary"
				trailingIcon="open_in_new"
				target="_blank"
				rel="noopener"
				data-sveltekit-reload
			>
				{live ? 'View store' : 'Preview'}
			</Button>
		{/snippet}
	</PageHeader>

	<Notify
		on={form}
		tone={form && 'unpublished' in form ? 'info' : 'success'}
		message={form && 'published' in form
			? `Your store is live at ${data.host}. Customers can now place orders.`
			: form && 'unpublished' in form
				? 'Your store is offline. Visitors see a “getting ready” page.'
				: form && 'saved' in form
					? 'Storefront settings saved.'
					: null}
	/>
	{#if form && 'message' in form}
		<Alert tone="danger">{form.message}</Alert>
	{/if}

	<!-- Publish -->
	<section class="card overflow-hidden">
		<div class="flex flex-wrap items-center justify-between gap-4 p-5 sm:p-6">
			<div>
				<h2 class="section-title">Publish</h2>
				<p class="section-sub font-mono">{data.host}</p>
			</div>
			{#if suspended}
				<Badge tone="danger">Suspended</Badge>
			{:else if live}
				<Badge tone="success">Live</Badge>
			{:else}
				<Badge tone="neutral">Not published</Badge>
			{/if}
		</div>

		{#if suspended}
			<p class="border-t border-line px-5 py-4 text-ui text-ink-mute sm:px-6">
				Your store is suspended by SymphoKart. Please contact support.
			</p>
		{:else}
			{#if !live}
				<ul class="space-y-2.5 border-t border-line px-5 py-4 sm:px-6">
					{#each steps as s (s.label)}
						<li class="flex items-center gap-3 text-ui">
							<span
								class="grid size-6 place-items-center rounded-full {s.done
									? 'bg-brand-soft text-brand-ink'
									: 'bg-surface-2 text-ink-mute'}"
							>
								<Icon name={s.done ? 'check' : 'radio_button_unchecked'} size={15} />
							</span>
							<span class="flex-1 {s.done ? 'text-ink-soft' : 'text-ink'}">{s.label}</span>
							{#if !s.done}<a
									href={s.href}
									class="text-xs font-medium text-brand-strong hover:underline"
								>
									Set up
								</a>{/if}
						</li>
					{/each}
				</ul>
			{/if}
			{#if c.payments && !c.webhook}
				<div class="border-t border-line px-5 py-3.5 sm:px-6">
					<p class="text-xs text-ink-mute">
						Recommended: <a
							href="/admin/settings/payments"
							class="font-medium text-brand-strong hover:underline"
						>
							add a Razorpay webhook
						</a>
						so payments are confirmed even if a customer closes the page too early.
					</p>
				</div>
			{/if}
			{#if c.mode === 'test'}
				<div class="border-t border-line px-5 py-3.5 sm:px-6">
					<p class="text-xs text-warn-ink">
						Razorpay is in test mode: customers can place orders but no real money moves. Switch to
						live keys when you are ready to sell.
					</p>
				</div>
			{/if}
			{#if data.canPublish}
				<div
					class="flex flex-wrap items-center justify-end gap-2 border-t border-line bg-surface-2 px-5 py-3 sm:px-6"
				>
					{#if live}
						<form method="POST" action="?/unpublish" use:enhance>
							<Button
								type="submit"
								variant="destructive"
								icon="visibility_off"
								onclick={(e: MouseEvent) => {
									if (
										!confirm(
											'Take your store offline? Customers will not be able to order until you publish again.'
										)
									)
										e.preventDefault();
								}}
							>
								Unpublish
							</Button>
						</form>
					{:else}
						<form method="POST" action="?/publish" use:enhance>
							<Button type="submit" icon="rocket_launch" disabled={!c.ready}>Publish store</Button>
						</form>
					{/if}
				</div>
			{:else}
				<p class="border-t border-line px-5 py-3 text-xs text-ink-mute sm:px-6">
					Only the store owner can publish.
				</p>
			{/if}
		{/if}
	</section>

	<!-- Logo: its own form, because it uploads a file -->
	<section class="card p-5 sm:p-6">
		<h2 class="section-title">Logo</h2>
		<p class="section-sub">
			Shown at the top and bottom of your store. A PNG with a transparent background looks best.
			JPEG, PNG or WebP, up to 4 MB.
		</p>
		{#if logoError}
			<div class="mt-3"><Alert tone="danger">{logoError}</Alert></div>
		{/if}
		<!-- The store's header as shoppers see it, in the chosen theme. -->
		<div
			class="mt-4 flex h-[4.5rem] items-center justify-between gap-4 rounded-xl border border-line px-4 sm:px-5 {darkHeader
				? 'bg-ink text-white'
				: 'bg-canvas text-ink'}"
			style={lightThemeStyle(getTheme(theme))}
		>
			<StoreBrand
				theme={getTheme(theme).id}
				name={data.store.name}
				logoUrl={data.logo.url}
				withName={logoWithName}
				size="lg"
				light={darkHeader}
			/>
			<span
				class="flex shrink-0 items-center gap-3 {darkHeader ? 'text-white/80' : 'text-ink-mute'}"
				aria-hidden="true"
			>
				<Icon name="search" size={20} /><Icon name="shopping_bag" size={20} />
			</span>
		</div>
		{#if data.hasProfile}
			<div class="mt-4 flex flex-wrap items-center gap-x-4 gap-y-3">
				<form
					method="POST"
					action="?/logoUpload"
					enctype="multipart/form-data"
					use:enhance={() => {
						logoBusy = true;
						return async ({ update }) => {
							await update();
							logoBusy = false;
						};
					}}
				>
					<label
						class="interactive inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-line-2 bg-surface px-3.5 text-ui font-semibold text-ink focus-within:ring-2 focus-within:ring-brand/40 hover:border-ink-faint"
					>
						<Icon
							name={logoBusy ? 'progress_activity' : 'upload'}
							size={16}
							class={logoBusy ? 'animate-spin' : ''}
						/>
						{data.logo.url ? 'Replace logo' : 'Upload logo'}
						<input
							type="file"
							name="logo"
							accept={ACCEPTED_IMAGE_TYPES}
							class="sr-only"
							disabled={logoBusy}
							onchange={pickLogo}
						/>
					</label>
				</form>
				{#if data.logo.url}
					<form method="POST" action="?/logoRemove" use:enhance>
						<Button type="submit" variant="ghost">Remove</Button>
					</form>
					<form
						method="POST"
						action="?/logoName"
						class="sm:ml-auto"
						use:enhance={() =>
							({ update }) =>
								update({ reset: false })}
					>
						<label class="flex cursor-pointer items-center gap-2.5 text-ui text-ink-soft">
							<input
								type="checkbox"
								name="withName"
								bind:checked={logoWithName}
								class="rounded border-line-2 text-brand focus:ring-brand/30"
								onchange={(e) => e.currentTarget.form?.requestSubmit()}
							/>
							Show the store name next to the logo
						</label>
					</form>
				{/if}
			</div>
		{:else}
			<p class="mt-4 text-xs text-ink-mute">
				<a href="/admin/setup" class="font-medium text-brand-strong hover:underline">
					Add your business details
				</a> first.
			</p>
		{/if}
	</section>

	<!-- Look and delivery -->
	<a
		href="/admin/settings/storefront/home"
		class="card interactive flex items-center gap-4 p-5 hover:border-line-2 sm:p-6"
	>
		<span
			class="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand-ink"
			aria-hidden="true"
		>
			<Icon name="home" size={20} />
		</span>
		<span class="min-w-0 flex-1">
			<span class="section-title block">Home page</span>
			<span class="section-sub block">
				Headline, banner photo, announcement bar, featured products and sections.
			</span>
		</span>
		<Icon name="chevron_right" size={20} class="text-ink-mute" />
	</a>

	<form
		method="POST"
		action="?/settings"
		class="card overflow-hidden"
		use:enhance={() => {
			busy = true;
			return async ({ update }) => {
				await update({ reset: false });
				busy = false;
			};
		}}
	>
		<div class="p-5 sm:p-6">
			<h2 class="section-title">Theme</h2>
			<p class="section-sub">
				All themes work on phones and computers. You can change it at any time.
			</p>
			{#if errors.theme}<p class="mt-2 text-xs text-danger-strong">{errors.theme}</p>{/if}
			<div
				class="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3"
				role="radiogroup"
				aria-label="Theme"
			>
				{#each THEMES as t (t.id)}
					<label
						class="interactive cursor-pointer rounded-2xl border p-3 {theme === t.id
							? 'border-brand ring-2 ring-brand/20'
							: 'border-line hover:border-line-2'}"
					>
						<input type="radio" name="theme" value={t.id} bind:group={theme} class="sr-only" />
						<ThemePoster theme={t} />
						<p class="mt-2.5 flex items-center gap-1.5 text-ui font-semibold text-ink">
							{t.name}
							{#if theme === t.id}<Icon
									name="check_circle"
									size={16}
									filled
									class="text-brand"
								/>{/if}
						</p>
						<p class="mt-0.5 text-xs leading-relaxed text-ink-mute">{t.description}</p>
					</label>
				{/each}
			</div>
		</div>

		<div class="border-t border-line p-5 sm:p-6">
			<h2 class="section-title">Delivery charges</h2>
			<p class="section-sub">One flat charge per order. GST on it follows your products' rates.</p>
			<div class="mt-4 grid max-w-lg gap-4 sm:grid-cols-2">
				<TextField
					label="Delivery charge (₹)"
					name="shippingFee"
					inputmode="decimal"
					value={values?.shippingFee ?? data.settings.shippingFee}
					error={errors.shippingFee}
					hint="0 for free delivery."
				/>
				<TextField
					label="Free over (₹, optional)"
					name="freeOver"
					inputmode="decimal"
					value={values?.freeOver ?? data.settings.freeOver}
					error={errors.freeOver}
					hint="Orders at or above this ship free."
				/>
			</div>
		</div>

		<div class="border-t border-line p-5 sm:p-6">
			<h2 class="section-title">Returns and exchanges</h2>
			<p class="section-sub">
				After delivery, customers can ask for a return or exchange from their order page for this
				many days. You approve or decline each request.
			</p>
			<div class="mt-4 max-w-56">
				<TextField
					label="Return window (days)"
					name="returnDays"
					type="number"
					min="0"
					max="30"
					inputmode="numeric"
					value={values?.returnDays ?? data.settings.returnDays}
					error={errors.returnDays}
					hint="0 turns returns off."
				/>
			</div>
		</div>

		<div class="flex justify-end border-t border-line bg-surface-2 px-5 py-3 sm:px-6">
			{#if data.hasProfile}
				<Button type="submit" loading={busy}>Save</Button>
			{:else}
				<p class="text-xs text-ink-mute">
					<a href="/admin/setup" class="font-medium text-brand-strong hover:underline">
						Add your business details
					</a> first.
				</p>
			{/if}
		</div>
	</form>
</div>
