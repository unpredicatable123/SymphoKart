<script lang="ts">
	import { enhance } from '$app/forms';
	import Alert from '$lib/components/Alert.svelte';
	import Badge from '$lib/components/Badge.svelte';
	import Button from '$lib/components/Button.svelte';
	import Icon from '$lib/components/Icon.svelte';
	import PageHeader from '$lib/components/PageHeader.svelte';
	import TextField from '$lib/components/TextField.svelte';
	import { THEMES, lightThemeStyle } from '$lib/storefront/themes';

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
	let busy = $state(false);

	const steps = $derived([
		{ done: c.business, label: 'Business details and GSTIN', href: '/admin/settings/business' },
		{ done: c.product, label: 'At least one active product', href: '/admin/products' },
		{ done: c.payments, label: 'Razorpay connected', href: '/admin/settings/payments' }
	]);
</script>

<svelte:head><title>Storefront · {data.store.name}</title></svelte:head>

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

	{#if form && 'published' in form}
		<Alert tone="success">Your store is live at {data.host}. Customers can now place orders.</Alert>
	{:else if form && 'unpublished' in form}
		<Alert tone="info">Your store is offline. Visitors see a “getting ready” page.</Alert>
	{:else if form && 'saved' in form}
		<Alert tone="success">Storefront settings saved.</Alert>
	{:else if form && 'message' in form}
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
			<div class="mt-4 grid gap-3 sm:grid-cols-3" role="radiogroup" aria-label="Theme">
				{#each THEMES as t (t.id)}
					<label
						class="interactive cursor-pointer rounded-2xl border p-3 {theme === t.id
							? 'border-brand ring-2 ring-brand/20'
							: 'border-line hover:border-line-2'}"
					>
						<input type="radio" name="theme" value={t.id} bind:group={theme} class="sr-only" />
						<!-- A small picture of the theme, drawn with its own accent. -->
						<div
							class="rounded-xl border border-line bg-canvas p-2"
							style={lightThemeStyle(t)}
							aria-hidden="true"
						>
							{#if t.announcement}<div class="mb-1.5 h-1.5 rounded-full bg-brand"></div>{/if}
							<div
								class="flex items-center gap-1.5 {t.header === 'centered' ? 'justify-center' : ''}"
							>
								<div class="h-2 w-10 rounded-full bg-ink"></div>
								{#if t.header === 'split'}<div
										class="ml-auto h-2 w-14 rounded-full bg-line-2"
									></div>{/if}
							</div>
							{#if t.hero === 'banner'}
								<div class="mt-2 h-8 rounded-md bg-brand"></div>
							{:else if t.hero === 'type'}
								<div class="mx-auto mt-2 h-3 w-20 rounded-full bg-ink"></div>
								<div class="mx-auto mt-1 h-2 w-8 rounded-full bg-brand"></div>
							{:else}
								<div class="mt-2 h-8 rounded-md border border-line bg-surface p-1.5">
									<div class="h-2 w-12 rounded-full bg-ink"></div>
								</div>
							{/if}
							<div
								class="mt-2 grid gap-1 {t.columns === 3
									? 'grid-cols-3'
									: t.columns === 4
										? 'grid-cols-4'
										: 'grid-cols-5'}"
							>
								{#each Array(t.columns) as _, i (i)}
									<div
										class="{t.imageRatio === 'portrait'
											? 'aspect-[4/5]'
											: 'aspect-square'} rounded {t.card === 'bordered'
											? 'border border-line bg-surface'
											: 'bg-surface-3'}"
									></div>
								{/each}
							</div>
						</div>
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
