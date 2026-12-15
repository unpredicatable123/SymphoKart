<script lang="ts">
	import type { Snippet } from 'svelte';
	import { page, navigating } from '$app/state';
	import { afterNavigate } from '$app/navigation';
	import Icon from '$lib/components/Icon.svelte';
	import { formatINR } from '$lib/format';
	import { themeStyle, type Theme } from '$lib/storefront/themes';
	import { monogram } from '$lib/storefront/motion';

	/**
	 * The storefront frame for every theme (always light): offer bar, sticky
	 * header with categories, search, account and cart, a slide-in menu on
	 * phones, a loading bar between pages, and the footer with the seller's
	 * details. The theme re-points the brand tokens and picks the header layout.
	 */
	let {
		store,
		theme,
		settings,
		categories,
		announcement = null,
		cartCount,
		customer,
		preview,
		children
	}: {
		store: { name: string; slug: string };
		theme: Theme;
		settings: {
			shippingFeePaise: number;
			freeShippingOverPaise: number | null;
			supportEmail: string | null;
			phone: string | null;
			legalName: string | null;
			city: string | null;
			returnWindowDays?: number;
		};
		categories: { id: string; name: string; slug: string }[];
		/** The merchant's own bar text (Home page settings); shown on every theme. */
		announcement?: string | null;
		cartCount: number;
		customer: { name: string } | null;
		preview: boolean;
		children: Snippet;
	} = $props();

	const path = $derived(page.url.pathname as string);
	const q = $derived(path === '/products' ? (page.url.searchParams.get('q') ?? '') : '');
	const activeCategory = $derived(
		path === '/products' ? (page.url.searchParams.get('category') ?? '') : null
	);

	const offer = $derived(
		settings.shippingFeePaise === 0
			? 'Free delivery on every order'
			: settings.freeShippingOverPaise != null
				? `Free delivery on orders over ${formatINR(settings.freeShippingOverPaise)}`
				: null
	);
	/** The bar: the merchant's line first, then the store's own promises. */
	const messages = $derived(
		[
			announcement,
			offer,
			'Secure payments with UPI, cards and netbanking',
			settings.returnWindowDays ? `Easy returns within ${settings.returnWindowDays} days` : null
		].filter((m): m is string => !!m)
	);
	const showBar = $derived(!!announcement || (theme.announcement && messages.length > 0));
	const barMessages = $derived(announcement && !theme.announcement ? [announcement] : messages);

	// Rotate the bar's messages on calm themes; busy themes scroll them.
	let barIndex = $state(0);
	$effect(() => {
		if (theme.ticker || barMessages.length < 2) return;
		const t = setInterval(() => (barIndex = (barIndex + 1) % barMessages.length), 4500);
		return () => clearInterval(t);
	});

	let scrollY = $state(0);
	const scrolled = $derived(scrollY > 12);

	let menuOpen = $state(false);
	let searchOpen = $state(false);
	let searchInput = $state<HTMLInputElement | null>(null);
	afterNavigate(() => {
		menuOpen = false;
		searchOpen = false;
	});
	$effect(() => {
		document.documentElement.style.overflow = menuOpen ? 'hidden' : '';
		return () => {
			document.documentElement.style.overflow = '';
		};
	});
	$effect(() => {
		if (searchOpen) searchInput?.focus();
	});

	// The cart badge gives a small bounce when something is added.
	let bump = $state(false);
	let lastCount: number | null = null;
	$effect(() => {
		const n = cartCount;
		if (lastCount !== null && n > lastCount) {
			bump = true;
			setTimeout(() => (bump = false), 650);
		}
		lastCount = n;
	});

	const initials = $derived(monogram(store.name));
	const firstName = $derived(customer ? customer.name.split(' ')[0] : null);
	const loading = $derived(!!navigating.to);
</script>

<svelte:window
	bind:scrollY
	onkeydown={(e) => {
		if (e.key === 'Escape') {
			menuOpen = false;
			searchOpen = false;
		}
	}}
/>

{#snippet brand(size: 'md' | 'lg')}
	<a href="/" class="group flex min-w-0 items-center gap-2.5" aria-label="{store.name} home">
		<span
			class="grid shrink-0 place-items-center rounded-[var(--sf-radius-sm)] bg-brand font-semibold text-white transition-transform duration-300 group-hover:scale-105 {size ===
			'lg'
				? 'size-10 text-base'
				: 'size-9 text-sm'}"
			aria-hidden="true"
		>
			{initials}
		</span>
		<span
			class="truncate font-semibold tracking-[-0.03em] text-ink {size === 'lg'
				? 'text-xl'
				: 'text-lg'}"
		>
			{store.name}
		</span>
	</a>
{/snippet}

{#snippet searchField(withRef: boolean)}
	<label
		class="group flex h-11 w-full items-center gap-2 rounded-full border border-line-2 bg-surface-2/70 px-4 transition-all duration-200 focus-within:border-brand focus-within:bg-surface focus-within:shadow-[0_0_0_4px_color-mix(in_srgb,var(--color-brand)_14%,transparent)] hover:border-ink-faint"
	>
		<Icon name="search" size={19} class="text-ink-mute group-focus-within:text-brand" />
		<span class="sr-only">Search products</span>
		{#if withRef}
			<input
				bind:this={searchInput}
				name="q"
				type="search"
				value={q}
				placeholder="Search for products"
				class="h-full min-w-0 flex-1 border-0 bg-transparent p-0 text-sm text-ink placeholder:text-ink-faint focus:ring-0"
			/>
		{:else}
			<input
				name="q"
				type="search"
				value={q}
				placeholder="Search for products"
				class="h-full min-w-0 flex-1 border-0 bg-transparent p-0 text-sm text-ink placeholder:text-ink-faint focus:ring-0"
			/>
		{/if}
	</label>
{/snippet}

{#snippet search(cls: string, withRef = false)}
	<form action="/products" method="GET" role="search" class={cls}>
		{@render searchField(withRef)}
	</form>
{/snippet}

{#snippet iconButton(icon: string, label: string, onclick: () => void, extra = '')}
	<button
		type="button"
		class="interactive grid size-10 place-items-center rounded-full text-ink-soft hover:bg-surface-2 hover:text-ink {extra}"
		aria-label={label}
		{onclick}
	>
		<Icon name={icon} size={22} />
	</button>
{/snippet}

{#snippet actions()}
	<nav class="flex items-center gap-0.5" aria-label="Your account and cart">
		{#if theme.header === 'centered'}
			{@render iconButton('search', 'Search', () => (searchOpen = !searchOpen))}
		{/if}
		<a
			href={customer ? '/account' : '/account/login'}
			class="interactive hidden h-10 items-center gap-1.5 rounded-full px-3 text-sm font-medium text-ink-soft hover:bg-surface-2 hover:text-ink sm:flex"
		>
			<Icon name="person" size={21} />
			<span class="hidden lg:inline">{firstName ?? 'Sign in'}</span>
		</a>
		<a
			href="/cart"
			class="interactive relative flex h-10 items-center gap-1.5 rounded-full px-3 text-sm font-medium text-ink-soft hover:bg-surface-2 hover:text-ink"
			aria-label={`Cart, ${cartCount} item${cartCount === 1 ? '' : 's'}`}
		>
			<Icon name="shopping_bag" size={21} />
			<span class="hidden lg:inline">Cart</span>
			{#if cartCount > 0}
				<span
					class="absolute top-0.5 right-0.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-brand px-1 text-[10.5px] font-semibold text-white tabular-nums ring-2 ring-surface lg:static lg:ring-0 {bump
						? 'sf-bump'
						: ''}"
				>
					{cartCount > 99 ? '99+' : cartCount}
				</span>
			{/if}
		</a>
	</nav>
{/snippet}

{#snippet categoryLink(href: string, label: string, active: boolean)}
	<a
		{href}
		class="sf-navlink relative shrink-0 py-3 text-sm font-medium transition-colors {active
			? 'is-active text-ink'
			: 'text-ink-soft hover:text-ink'}"
		aria-current={active ? 'page' : undefined}
	>
		{label}
	</a>
{/snippet}

<div
	class="sf-root flex min-h-dvh flex-col bg-canvas text-ink"
	style={themeStyle(theme)}
	data-store-theme={theme.id}
>
	<a
		href="#main-content"
		class="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[60] focus:rounded-lg focus:bg-surface focus:px-3 focus:py-2 focus:shadow-md"
	>
		Skip to content
	</a>

	<!-- Loading bar between pages -->
	<div
		class="pointer-events-none fixed inset-x-0 top-0 z-[70] h-0.5 overflow-hidden"
		aria-hidden="true"
	>
		{#if loading}<div class="sf-progress h-full bg-brand"></div>{/if}
	</div>

	{#if preview}
		<div class="bg-ink px-4 py-2 text-center text-xs text-on-dark">
			<Icon name="visibility" size={14} class="mr-1 align-[-2px]" />
			Preview: only you can see this store.
			<a href="/admin/settings/storefront" class="font-semibold underline underline-offset-2">
				Publish it
			</a> when you are ready.
		</div>
	{/if}

	{#if showBar}
		<div class="overflow-hidden bg-brand-deep text-xs font-medium text-white">
			{#if theme.ticker && barMessages.length > 1}
				<div class="sf-ticker flex w-max py-2 whitespace-nowrap">
					{#each [0, 1] as copy (copy)}
						<div class="flex shrink-0 gap-12 pr-12" aria-hidden={copy === 1}>
							{#each barMessages as m (m)}
								<span class="inline-flex items-center gap-2">
									<span class="size-1 rounded-full bg-white/60"></span>{m}
								</span>
							{/each}
						</div>
					{/each}
				</div>
			{:else}
				<div class="grid h-8 place-items-center px-4 text-center">
					{#key barIndex}
						<p class="sf-fade-swap truncate">{barMessages[barIndex % barMessages.length]}</p>
					{/key}
				</div>
			{/if}
		</div>
	{/if}

	<header
		class="vt-header sticky top-0 z-40 border-b transition-[background-color,box-shadow,border-color] duration-300 {scrolled
			? 'border-line bg-surface/90 shadow-[0_6px_24px_-12px_rgb(18_22_20/0.18)] backdrop-blur-md'
			: 'border-line/70 bg-surface'}"
	>
		{#if theme.header === 'centered'}
			<div
				class="mx-auto grid max-w-7xl grid-cols-[1fr_auto_1fr] items-center gap-4 px-4 transition-[height] duration-300 sm:px-8 {scrolled
					? 'h-14'
					: 'h-[4.5rem]'}"
			>
				<div class="flex items-center gap-6">
					{@render iconButton('menu', 'Open menu', () => (menuOpen = true), '-ml-2 md:hidden')}
					<nav class="hidden items-center gap-6 md:flex" aria-label="Shop">
						{@render categoryLink('/products', 'Shop all', activeCategory === '')}
						{#each categories.slice(0, 3) as c (c.id)}
							{@render categoryLink(
								`/products?category=${c.slug}`,
								c.name,
								activeCategory === c.slug
							)}
						{/each}
					</nav>
				</div>
				<div class="col-start-2 flex min-w-0 justify-center">{@render brand('lg')}</div>
				<div class="flex justify-end">{@render actions()}</div>
			</div>
			{#if searchOpen}
				<div class="sf-drop border-t border-line bg-surface px-4 py-3 sm:px-8">
					{@render search('mx-auto max-w-2xl', true)}
				</div>
			{/if}
		{:else}
			<div
				class="mx-auto flex max-w-7xl items-center gap-3 px-4 transition-[height] duration-300 sm:gap-6 sm:px-8 {scrolled
					? 'h-14'
					: 'h-16'}"
			>
				{@render iconButton('menu', 'Open menu', () => (menuOpen = true), '-ml-2 md:hidden')}
				{@render brand('md')}
				{@render search('mx-auto hidden w-full max-w-xl md:block')}
				<div class="ml-auto md:ml-0">{@render actions()}</div>
			</div>
			<div class="px-4 pb-3 md:hidden">{@render search('')}</div>
			{#if categories.length}
				<nav
					class="sf-scroll mx-auto hidden max-w-7xl gap-7 overflow-x-auto px-4 sm:px-8 md:flex"
					aria-label="Categories"
				>
					{@render categoryLink('/products', 'Shop all', activeCategory === '')}
					{#each categories as c (c.id)}
						{@render categoryLink(
							`/products?category=${c.slug}`,
							c.name,
							activeCategory === c.slug
						)}
					{/each}
				</nav>
			{/if}
		{/if}
	</header>

	<!-- Menu drawer (phones) -->
	{#if menuOpen}
		<div class="fixed inset-0 z-50 md:hidden" role="dialog" aria-modal="true" aria-label="Menu">
			<button
				type="button"
				class="sf-backdrop absolute inset-0 bg-ink/40 backdrop-blur-[2px]"
				aria-label="Close menu"
				onclick={() => (menuOpen = false)}
			></button>
			<aside
				class="sf-drawer absolute inset-y-0 left-0 flex w-[min(20rem,86vw)] flex-col bg-surface shadow-2xl"
			>
				<div class="flex h-16 items-center justify-between gap-3 border-b border-line px-4">
					{@render brand('md')}
					{@render iconButton('close', 'Close menu', () => (menuOpen = false))}
				</div>
				<nav class="flex-1 overflow-y-auto px-2 py-3" aria-label="Shop">
					<p class="px-3 pb-2 text-[11px] font-semibold tracking-[0.08em] text-ink-mute uppercase">
						Shop
					</p>
					<a
						href="/products"
						class="flex items-center justify-between rounded-xl px-3 py-3 text-[15px] font-medium text-ink hover:bg-surface-2"
					>
						All products <Icon name="chevron_right" size={20} class="text-ink-faint" />
					</a>
					{#each categories as c, i (c.id)}
						<a
							href="/products?category={c.slug}"
							class="sf-stagger-item flex items-center justify-between rounded-xl px-3 py-3 text-[15px] text-ink-soft hover:bg-surface-2 hover:text-ink"
							style="--i: {i + 1}"
						>
							{c.name}
							<Icon name="chevron_right" size={20} class="text-ink-faint" />
						</a>
					{/each}
					<p
						class="mt-5 px-3 pb-2 text-[11px] font-semibold tracking-[0.08em] text-ink-mute uppercase"
					>
						Your account
					</p>
					<a
						href={customer ? '/account' : '/account/login'}
						class="flex items-center gap-3 rounded-xl px-3 py-3 text-[15px] text-ink-soft hover:bg-surface-2 hover:text-ink"
					>
						<Icon name="person" size={20} />
						{customer ? `Hi, ${firstName}` : 'Sign in or create an account'}
					</a>
					<a
						href="/cart"
						class="flex items-center gap-3 rounded-xl px-3 py-3 text-[15px] text-ink-soft hover:bg-surface-2 hover:text-ink"
					>
						<Icon name="shopping_bag" size={20} /> Cart
						{#if cartCount}<span class="ml-auto text-sm text-ink-mute tabular-nums">
								{cartCount}
							</span>{/if}
					</a>
				</nav>
				{#if settings.supportEmail || settings.phone}
					<div class="space-y-1 border-t border-line px-5 py-4 text-sm text-ink-mute">
						<p class="font-medium text-ink">Need help?</p>
						{#if settings.phone}<a href="tel:+91{settings.phone}" class="block hover:text-ink">
								+91 {settings.phone}
							</a>{/if}
						{#if settings.supportEmail}<a
								href="mailto:{settings.supportEmail}"
								class="block truncate hover:text-ink"
							>
								{settings.supportEmail}
							</a>{/if}
					</div>
				{/if}
			</aside>
		</div>
	{/if}

	<main id="main-content" class="vt-page flex-1">
		{@render children()}
	</main>

	<footer class="mt-20 border-t border-line bg-surface">
		<div
			class="mx-auto grid max-w-7xl grid-cols-2 gap-x-6 gap-y-10 px-4 py-14 text-sm sm:grid-cols-2 sm:px-8 lg:grid-cols-[1.4fr_1fr_1fr_1.2fr]"
		>
			<div class="col-span-2 sm:col-span-1">
				{@render brand('md')}
				<p class="mt-4 max-w-xs leading-relaxed text-ink-mute">
					{#if settings.legalName && settings.legalName !== store.name}
						Sold by {settings.legalName}{settings.city ? `, ${settings.city}` : ''}.
					{:else if settings.city}
						Based in {settings.city}.
					{/if}
					Order online and pay securely. Every order comes with an invoice.
				</p>
			</div>
			<div>
				<p class="font-semibold text-ink">Shop</p>
				<ul class="mt-4 space-y-2.5 text-ink-mute">
					<li><a href="/products" class="sf-link">All products</a></li>
					{#each categories.slice(0, 5) as c (c.id)}
						<li><a href="/products?category={c.slug}" class="sf-link">{c.name}</a></li>
					{/each}
					<li><a href="/products?sale=1" class="sf-link">On sale</a></li>
				</ul>
			</div>
			<div>
				<p class="font-semibold text-ink">Help</p>
				<ul class="mt-4 space-y-2.5 text-ink-mute">
					<li>
						<a href={customer ? '/account' : '/account/login'} class="sf-link">Your orders</a>
					</li>
					<li><a href="/cart" class="sf-link">Cart</a></li>
					<li>
						<a href={customer ? '/account/details' : '/account/register'} class="sf-link">
							{customer ? 'Account details' : 'Create an account'}
						</a>
					</li>
					{#if settings.returnWindowDays}
						<li>Returns within {settings.returnWindowDays} days of delivery</li>
					{/if}
				</ul>
			</div>
			<div class="col-span-2 sm:col-span-1">
				<p class="font-semibold text-ink">Contact</p>
				<ul class="mt-4 space-y-2.5 text-ink-mute">
					{#if settings.phone}
						<li>
							<a href="tel:+91{settings.phone}" class="sf-link inline-flex items-center gap-2">
								<Icon name="call" size={16} /> +91 {settings.phone}
							</a>
						</li>
					{/if}
					{#if settings.supportEmail}
						<li>
							<a
								href="mailto:{settings.supportEmail}"
								class="sf-link inline-flex max-w-full items-center gap-2"
							>
								<Icon name="mail" size={16} /><span class="truncate">{settings.supportEmail}</span>
							</a>
						</li>
					{/if}
				</ul>
				<p class="mt-6 flex items-center gap-1.5 text-xs font-medium text-ink-soft">
					<Icon name="lock" size={15} class="text-brand-strong" /> Secure payments by Razorpay
				</p>
				<ul class="mt-2.5 flex flex-wrap gap-1.5" aria-label="Ways to pay">
					{#each ['UPI', 'Cards', 'Netbanking', 'Wallets'] as m (m)}
						<li
							class="rounded-md border border-line bg-canvas px-2 py-1 text-[11px] font-semibold text-ink-soft"
						>
							{m}
						</li>
					{/each}
				</ul>
			</div>
		</div>
		<div class="border-t border-line">
			<div
				class="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-5 text-xs text-ink-mute sm:px-8"
			>
				<p>© {new Date().getFullYear()} {settings.legalName || store.name}</p>
				<p>Powered by Sympho<span class="font-semibold text-brand-strong">Kart</span></p>
			</div>
		</div>
	</footer>
</div>

<style>
	/* Storefront motion. All of it stops under prefers-reduced-motion (layout.css). */
	:global(.sf-reveal) {
		opacity: 0;
		transform: translateY(22px);
		transition:
			opacity 0.7s var(--ease-out-soft) var(--sf-delay, 0ms),
			transform 0.8s var(--ease-spring) var(--sf-delay, 0ms);
	}
	:global(.sf-reveal.sf-in) {
		opacity: 1;
		transform: none;
	}
	@media (prefers-reduced-motion: reduce) {
		:global(.sf-reveal) {
			opacity: 1;
			transform: none;
		}
	}

	:global(.sf-link) {
		transition: color 0.2s var(--ease-out-soft);
	}
	:global(.sf-link:hover) {
		color: var(--color-ink);
	}

	/* Category links: an underline that grows from the centre. */
	.sf-navlink::after {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 2px;
		border-radius: 2px;
		background: var(--color-brand);
		transform: scaleX(0);
		transition: transform 0.3s var(--ease-spring);
	}
	.sf-navlink:hover::after,
	.sf-navlink:global(.is-active)::after {
		transform: scaleX(1);
	}

	.sf-scroll {
		scrollbar-width: none;
	}

	.sf-progress {
		width: 100%;
		transform-origin: left;
		animation: sf-progress 2.4s cubic-bezier(0.1, 0.7, 0.2, 1) forwards;
	}
	@keyframes sf-progress {
		from {
			transform: scaleX(0.05);
		}
		to {
			transform: scaleX(0.92);
		}
	}

	.sf-ticker {
		animation: sf-ticker 38s linear infinite;
	}
	.sf-ticker:hover {
		animation-play-state: paused;
	}
	@keyframes sf-ticker {
		to {
			transform: translateX(-50%);
		}
	}

	.sf-fade-swap {
		animation: sf-fade-swap 0.5s var(--ease-out-soft) both;
	}
	@keyframes sf-fade-swap {
		from {
			opacity: 0;
			transform: translateY(6px);
		}
	}

	.sf-drop {
		animation: sf-drop 0.28s var(--ease-spring) both;
	}
	@keyframes sf-drop {
		from {
			opacity: 0;
			transform: translateY(-6px);
		}
	}

	.sf-backdrop {
		animation: sf-fade 0.25s var(--ease-out-soft) both;
	}
	.sf-drawer {
		animation: sf-drawer 0.38s var(--ease-spring) both;
	}
	.sf-stagger-item {
		animation: sf-item 0.4s var(--ease-spring) both;
		animation-delay: calc(min(var(--i), 10) * 25ms + 80ms);
	}
	@keyframes sf-fade {
		from {
			opacity: 0;
		}
	}
	@keyframes sf-drawer {
		from {
			transform: translateX(-100%);
		}
	}
	@keyframes sf-item {
		from {
			opacity: 0;
			transform: translateX(-10px);
		}
	}

	.sf-bump {
		animation: sf-bump 0.6s var(--ease-spring);
	}
	@keyframes sf-bump {
		30% {
			transform: scale(1.35);
		}
		60% {
			transform: scale(0.92);
		}
	}
</style>
