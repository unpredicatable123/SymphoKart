<script lang="ts">
	import { tick, type Snippet } from 'svelte';
	import { page, navigating } from '$app/state';
	import { afterNavigate } from '$app/navigation';
	import Icon from '$lib/components/Icon.svelte';
	import { formatRupees } from '$lib/format';
	import { themeStyle, type Theme } from '$lib/storefront/themes';
	import StoreBrand from './StoreBrand.svelte';
	import MahalRule from './themes/MahalRule.svelte';

	/**
	 * The storefront frame for every theme (always light): offer bar, sticky
	 * header with categories, search, account and cart, a slide-in menu on
	 * phones, a loading bar between pages, and the footer with the seller's
	 * details. Each theme has its own header and footer: Lotus a calm pill
	 * navigation and a big serif name, Studio a wide wordmark with a sliding
	 * segmented menu and a black footer, Bazaar a chunky search bar with
	 * category chips and a terracotta footer with a wavy edge, Volt a dark
	 * control bar with the search built in, Mahal the name centred over a
	 * double gold line and a wine footer with a palace parapet.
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
		referral = null,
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
			logoUrl: string | null;
			logoWithName: boolean;
		};
		categories: { id: string; name: string; slug: string }[];
		/** The merchant's own bar text (Home page settings); shown on every theme. */
		announcement?: string | null;
		cartCount: number;
		customer: { name: string } | null;
		preview: boolean;
		/** Refer-a-friend amounts, when the store has it switched on. */
		referral?: { friendPaise: number; rewardPaise: number } | null;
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
				? `Free delivery on orders over ${formatRupees(settings.freeShippingOverPaise)}`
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

	const navCategories = $derived(
		categories.slice(0, theme.id === 'studio' || theme.id === 'mahal' ? 3 : 4)
	);

	// Studio's segmented menu: a black pill slides to the hovered or current link.
	let segNav = $state<HTMLElement>();
	let seg = $state<{ x: number; w: number } | null>(null);
	let segHover = $state<string | null>(null);
	function segTo(el: Element | null | undefined) {
		seg = el instanceof HTMLElement ? { x: el.offsetLeft, w: el.offsetWidth } : null;
	}
	function segReset() {
		segHover = null;
		segTo(segNav?.querySelector('[aria-current="page"]'));
	}
	$effect(() => {
		void path;
		void activeCategory;
		if (!segNav) return;
		tick().then(segReset);
		document.fonts?.ready.then(segReset);
	});
	/** The header's shop links, with the current page marked. */
	const links = $derived([
		{ href: '/products', name: 'Shop all', on: activeCategory === '' },
		...navCategories.map((c) => ({
			href: `/products?category=${c.slug}`,
			name: c.name,
			on: activeCategory === c.slug
		}))
	]);
	// Footer colours: Lotus on paper, Studio on black, Bazaar on terracotta,
	// Volt on near-black, Mahal on wine.
	const FOOTER_HEAD = {
		lotus: 'font-[family-name:var(--sf-display)] text-lg text-ink italic',
		studio: 'text-[10.5px] font-semibold tracking-[0.22em] text-white/50 uppercase',
		bazaar: 'font-[family-name:var(--sf-display)] text-lg font-extrabold text-white',
		volt: 'font-[family-name:var(--sf-display)] text-lg font-semibold text-[var(--sf-spark)]',
		mahal:
			'font-[family-name:var(--sf-display)] text-base tracking-[0.08em] text-[var(--sf-gilt)] uppercase'
	};
	const FOOTER_PAY = {
		lotus: 'rounded-full border border-line-2 text-ink-soft',
		studio: 'border border-white/25 text-white/75',
		bazaar: 'rounded-md bg-white/15 text-white',
		volt: 'bg-white/10 text-white',
		mahal: 'border border-[var(--sf-gold)] text-[var(--sf-gilt)]'
	};
	const fHead = $derived(FOOTER_HEAD[theme.id]);
	const wideFrame = $derived(theme.id === 'studio' || theme.id === 'volt');
	const fMute = $derived(theme.id === 'lotus' ? 'text-ink-mute' : 'text-white/75');
	const fLink = $derived(
		`transition-colors duration-200 ${theme.id === 'lotus' ? 'hover:text-ink' : 'hover:text-white'}`
	);
	const studioWord = $derived(
		`${Math.min(19, 94 / (Math.max(store.name.length, 4) * 0.74)).toFixed(2)}vw`
	);
	const mahalWord = $derived(
		`${Math.min(11, 88 / (Math.max(store.name.length, 4) * 0.76)).toFixed(2)}vw`
	);
	const firstName = $derived(customer ? customer.name.split(' ')[0] : null);
	const loading = $derived(!!navigating.to);
</script>

<svelte:head>
	<link rel="stylesheet" href={theme.font.href} />
</svelte:head>

<svelte:window
	bind:scrollY
	onkeydown={(e) => {
		if (e.key === 'Escape') {
			menuOpen = false;
			searchOpen = false;
		}
	}}
/>

{#snippet brand(size: 'md' | 'lg', light = false)}
	<a href="/" class="flex min-w-0 items-center" aria-label="{store.name} home">
		<StoreBrand
			theme={theme.id}
			name={store.name}
			logoUrl={settings.logoUrl}
			withName={settings.logoWithName}
			{size}
			{light}
		/>
	</a>
{/snippet}

{#snippet searchField(withRef: boolean)}
	<label
		class="group flex h-11 w-full items-center gap-2 rounded-[var(--sf-button)] px-4 transition-all {theme.id ===
		'bazaar'
			? 'border-2 border-ink bg-surface pr-1'
			: 'border border-line-2 bg-surface-2/70'} duration-200 focus-within:border-brand focus-within:bg-surface focus-within:shadow-[0_0_0_4px_color-mix(in_srgb,var(--color-brand)_14%,transparent)] hover:border-ink-faint"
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
		{#if theme.id === 'bazaar'}
			<button
				type="submit"
				class="grid size-8 shrink-0 place-items-center rounded-full bg-brand text-white hover:bg-brand-mid"
				aria-label="Search"
			>
				<Icon name="arrow_forward" size={18} />
			</button>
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
		{#if theme.id !== 'bazaar'}
			{@render iconButton('search', 'Search', () => (searchOpen = !searchOpen))}
		{/if}
		<a
			href={customer ? '/account' : '/account/login'}
			class="interactive hidden h-10 items-center gap-1.5 rounded-full px-3 text-sm font-medium text-ink-soft hover:bg-surface-2 hover:text-ink sm:flex"
		>
			<Icon name="person" size={21} />
			<span
				class="hidden whitespace-nowrap lg:inline {theme.id === 'studio'
					? 'text-[11px] font-semibold tracking-[0.16em] uppercase'
					: ''}"
			>
				{firstName ?? 'Sign in'}
			</span>
		</a>
		{#if theme.id === 'bazaar'}
			<a
				href="/cart"
				class="interactive relative flex h-10 items-center gap-1.5 rounded-full px-3 text-sm font-medium text-ink-soft hover:bg-surface-2 hover:text-ink"
				aria-label={`Cart, ${cartCount} item${cartCount === 1 ? '' : 's'}`}
			>
				<Icon name="shopping_bag" size={21} />
				<span class="hidden font-semibold lg:inline">Cart</span>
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
		{:else}
			<a
				href="/cart"
				class="ml-1 flex h-10 items-center gap-2 bg-ink px-4 text-white transition-colors hover:bg-brand-mid {theme.id ===
				'studio'
					? 'text-[11px] font-semibold tracking-[0.16em] uppercase'
					: 'rounded-full text-sm font-medium'}"
				aria-label={`Cart, ${cartCount} item${cartCount === 1 ? '' : 's'}`}
			>
				<Icon name="shopping_bag" size={19} class="sm:hidden" />
				<span class="hidden sm:inline">Cart</span>
				<span class="tabular-nums {bump ? 'sf-bump inline-block' : ''}">
					{theme.id === 'studio'
						? `(${cartCount > 99 ? '99+' : cartCount})`
						: cartCount > 99
							? '99+'
							: cartCount}
				</span>
			</a>
		{/if}
	</nav>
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
		<div
			class="overflow-hidden text-xs font-medium {theme.id === 'bazaar'
				? 'border-b-2 border-ink bg-[var(--sf-marigold)] font-bold text-ink'
				: theme.id === 'studio'
					? 'bg-ink tracking-[0.12em] text-white uppercase'
					: theme.id === 'mahal'
						? 'bg-brand-deep text-[var(--sf-gilt)]'
						: 'bg-brand-deep text-white'}"
		>
			{#if theme.ticker && barMessages.length > 1}
				<div class="sf-ticker flex w-max py-2 whitespace-nowrap">
					{#each [0, 1] as copy (copy)}
						<div class="flex shrink-0 gap-12 pr-12" aria-hidden={copy === 1}>
							{#each barMessages as m (m)}
								<span class="inline-flex items-center gap-2">
									<span class="size-1 rounded-full bg-current opacity-60"></span>{m}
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

	{#if theme.id === 'bazaar'}
		<header
			class="vt-header sticky top-0 z-40 border-b-2 transition-[background-color,box-shadow] duration-300 {scrolled
				? 'border-ink bg-canvas/95 shadow-[0_6px_0_-3px_rgb(43_26_16/0.08)] backdrop-blur-md'
				: 'border-ink bg-canvas'}"
		>
			<div
				class="mx-auto flex max-w-7xl items-center gap-3 px-4 transition-[height] duration-300 sm:gap-6 sm:px-8 {scrolled
					? 'h-14'
					: 'h-[4.25rem]'}"
			>
				{@render iconButton('menu', 'Open menu', () => (menuOpen = true), '-ml-2 md:hidden')}
				{@render brand('md')}
				{@render search('mx-auto hidden w-full max-w-xl md:block')}
				<div class="ml-auto md:ml-0">{@render actions()}</div>
			</div>
			<div class="px-4 pb-3 md:hidden">{@render search('')}</div>
			{#if categories.length}
				<nav
					class="sf-scroll mx-auto hidden max-w-7xl gap-2 overflow-x-auto px-4 pb-3 sm:px-8 md:flex"
					aria-label="Categories"
				>
					{#each [{ href: '/products', name: 'Shop all', on: activeCategory === '' }, { href: '/products?sale=1', name: 'On sale', on: false }, ...categories.map( (c) => ({ href: `/products?category=${c.slug}`, name: c.name, on: activeCategory === c.slug }) )] as l (l.href)}
						<a
							href={l.href}
							class="inline-flex h-8 shrink-0 items-center rounded-full border-2 px-3.5 text-[13px] font-bold transition-all duration-200 {l.on
								? 'border-ink bg-ink text-white'
								: 'border-ink/15 bg-surface text-ink-soft hover:-translate-y-0.5 hover:border-ink hover:text-ink'}"
							aria-current={l.on ? 'page' : undefined}
						>
							{l.name}
						</a>
					{/each}
				</nav>
			{/if}
		</header>
	{:else if theme.id === 'volt'}
		<header
			class="vt-header sticky top-0 z-40 bg-canvas/80 px-4 pt-2 pb-1 backdrop-blur-md sm:px-6"
		>
			<div
				class="volt-bar mx-auto flex max-w-[110rem] items-center gap-2 bg-ink pl-3 text-white transition-[height] duration-300 sm:gap-4 sm:pl-5 {scrolled
					? 'h-13'
					: 'h-16'}"
			>
				<button
					type="button"
					class="grid size-10 shrink-0 place-items-center text-white/80 hover:text-white lg:hidden"
					aria-label="Open menu"
					onclick={() => (menuOpen = true)}
				>
					<Icon name="menu" size={22} />
				</button>
				{@render brand('lg', true)}
				<nav
					class="ml-2 hidden h-10 min-w-0 flex-1 flex-wrap gap-x-1 overflow-hidden lg:flex xl:ml-6"
					aria-label="Shop"
				>
					{#each links as l (l.href)}
						<a
							href={l.href}
							class="volt-link flex h-10 items-center px-3 font-[family-name:var(--sf-display)] text-[15px] font-medium whitespace-nowrap {l.on
								? 'is-on text-white'
								: 'text-white/75 hover:text-white'}"
							aria-current={l.on ? 'page' : undefined}
						>
							{l.name}
						</a>
					{/each}
				</nav>
				<form
					action="/products"
					method="GET"
					role="search"
					class="ml-auto hidden w-64 shrink-0 xl:block 2xl:w-80"
				>
					<label
						class="flex h-10 items-center gap-2 bg-white/10 px-3 transition-colors focus-within:bg-white focus-within:text-ink hover:bg-white/15 focus-within:hover:bg-white"
					>
						<Icon name="search" size={19} class="opacity-70" />
						<span class="sr-only">Search products</span>
						<input
							name="q"
							type="search"
							value={q}
							placeholder="Search for products"
							class="h-full min-w-0 flex-1 border-0 bg-transparent p-0 text-sm text-inherit placeholder:text-current placeholder:opacity-70 focus:ring-0"
						/>
					</label>
				</form>
				<nav
					class="ml-auto flex shrink-0 items-center self-stretch xl:ml-0"
					aria-label="Your account and cart"
				>
					<button
						type="button"
						class="grid size-10 place-items-center text-white/80 hover:text-white xl:hidden"
						aria-label="Search"
						onclick={() => (searchOpen = !searchOpen)}
					>
						<Icon name="search" size={22} />
					</button>
					<a
						href={customer ? '/account' : '/account/login'}
						class="hidden h-10 items-center gap-1.5 px-3 text-sm font-medium whitespace-nowrap text-white/80 transition-colors hover:text-white sm:flex"
					>
						<Icon name="person" size={21} />
						<span class="hidden lg:inline">{firstName ?? 'Sign in'}</span>
					</a>
					<a
						href="/cart"
						class="ml-1 flex items-center gap-2 self-stretch bg-[var(--sf-spark)] pr-5 pl-4 font-[family-name:var(--sf-display)] text-base font-bold text-ink transition-colors hover:bg-white sm:ml-2 sm:pr-7 sm:pl-5"
						aria-label={`Cart, ${cartCount} item${cartCount === 1 ? '' : 's'}`}
					>
						<Icon name="shopping_bag" size={21} />
						<span class="tabular-nums {bump ? 'sf-bump inline-block' : ''}">
							{cartCount > 99 ? '99+' : cartCount}
						</span>
					</a>
				</nav>
			</div>
			{#if searchOpen}
				<div class="sf-drop mx-auto max-w-[110rem] bg-surface p-3 xl:hidden">
					{@render search('', true)}
				</div>
			{/if}
		</header>
	{:else if theme.id === 'mahal'}
		<header
			class="vt-header sticky top-0 z-40 border-b-4 border-double border-[var(--sf-gold)] transition-[background-color] duration-300 {scrolled
				? 'bg-canvas/92 backdrop-blur-md'
				: 'bg-canvas'}"
		>
			<div
				class="mx-auto grid max-w-[110rem] grid-cols-[1fr_auto_1fr] items-center gap-3 px-3 transition-[height] duration-300 sm:gap-6 sm:px-8 {scrolled
					? 'h-14'
					: 'h-[4.5rem]'}"
			>
				<div class="min-w-0">
					{@render iconButton('menu', 'Open menu', () => (menuOpen = true), 'lg:hidden')}
					<nav class="hidden h-10 flex-wrap gap-x-6 overflow-hidden lg:flex" aria-label="Shop">
						{#each links as l (l.href)}
							<a
								href={l.href}
								class="mahal-link flex h-10 items-center font-[family-name:var(--sf-display)] text-[15px] tracking-[0.04em] whitespace-nowrap {l.on
									? 'is-on text-brand'
									: 'text-ink-soft hover:text-brand'}"
								aria-current={l.on ? 'page' : undefined}
							>
								{l.name}
							</a>
						{/each}
					</nav>
				</div>
				<div class="flex max-w-[48vw] min-w-0 justify-center">{@render brand('lg')}</div>
				<nav class="flex items-center justify-end" aria-label="Your account and cart">
					{@render iconButton('search', 'Search', () => (searchOpen = !searchOpen))}
					<a
						href={customer ? '/account' : '/account/login'}
						class="interactive hidden h-10 items-center gap-1.5 px-2.5 text-ink-soft hover:text-brand sm:flex"
						aria-label={customer ? 'Your account' : 'Sign in'}
					>
						<Icon name="person" size={22} />
						<span class="hidden text-sm whitespace-nowrap xl:inline">{firstName ?? 'Sign in'}</span>
					</a>
					<a
						href="/cart"
						class="interactive relative grid size-10 place-items-center text-ink-soft hover:text-brand"
						aria-label={`Cart, ${cartCount} item${cartCount === 1 ? '' : 's'}`}
					>
						<Icon name="shopping_bag" size={22} />
						{#if cartCount > 0}
							<span
								class="absolute top-0 right-0 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-brand px-1 text-[10.5px] font-semibold text-white tabular-nums {bump
									? 'sf-bump'
									: ''}"
							>
								{cartCount > 99 ? '99+' : cartCount}
							</span>
						{/if}
					</a>
				</nav>
			</div>
			{#if searchOpen}
				<div class="sf-drop border-t border-line bg-canvas px-4 py-3 sm:px-8">
					{@render search('mx-auto max-w-2xl', true)}
				</div>
			{/if}
		</header>
	{:else}
		<header
			class="vt-header sticky top-0 z-40 transition-[background-color,box-shadow,border-color] duration-300 {theme.id ===
			'studio'
				? scrolled
					? 'border-b border-ink bg-canvas/90 backdrop-blur-md'
					: 'border-b border-transparent bg-canvas'
				: scrolled
					? 'border-b border-line bg-canvas/85 shadow-[0_10px_30px_-20px_rgb(18_22_20/0.25)] backdrop-blur-md'
					: 'border-b border-transparent bg-canvas'}"
		>
			<div
				class="mx-auto grid grid-cols-[1fr_auto] items-center gap-4 px-4 transition-[height] duration-300 sm:px-8 lg:grid-cols-[1fr_auto_1fr] {theme.id ===
				'studio'
					? 'max-w-[110rem]'
					: 'max-w-7xl'} {scrolled ? 'h-14' : 'h-[4.5rem]'}"
			>
				<div class="flex min-w-0 items-center gap-2">
					{@render iconButton('menu', 'Open menu', () => (menuOpen = true), '-ml-2 lg:hidden')}
					{@render brand('lg')}
				</div>
				{#if theme.id === 'studio'}
					<!-- svelte-ignore a11y_no_static_element_interactions -->
					<nav
						bind:this={segNav}
						class="relative hidden items-center rounded-full bg-surface p-1 lg:flex"
						aria-label="Shop"
						onpointerleave={segReset}
					>
						{#if seg}
							<span
								class="absolute top-1 bottom-1 rounded-full bg-ink transition-[left,width] duration-500 ease-(--ease-spring)"
								style:left="{seg.x}px"
								style:width="{seg.w}px"
								aria-hidden="true"
							></span>
						{/if}
						{#each links as l (l.href)}
							<a
								href={l.href}
								class="relative z-10 flex h-9 items-center rounded-full px-4 text-[11px] font-semibold tracking-[0.16em] whitespace-nowrap uppercase transition-colors duration-300 {(segHover ??
									(l.on ? l.href : null)) === l.href
									? 'text-white'
									: 'text-ink-soft hover:text-ink'}"
								aria-current={l.on ? 'page' : undefined}
								onpointerenter={(e) => {
									segHover = l.href;
									segTo(e.currentTarget);
								}}
								onfocus={(e) => {
									segHover = l.href;
									segTo(e.currentTarget);
								}}
								onblur={segReset}
							>
								{l.name}
							</a>
						{/each}
					</nav>
				{:else}
					<nav
						class="hidden items-center gap-1 rounded-full bg-surface/70 p-1 ring-1 ring-line lg:flex"
						aria-label="Shop"
					>
						{#each links as l (l.href)}
							<a
								href={l.href}
								class="flex h-9 items-center rounded-full px-4 text-sm whitespace-nowrap transition-colors duration-300 {l.on
									? 'bg-brand-soft font-medium text-brand-ink'
									: 'text-ink-soft hover:bg-surface hover:text-ink'}"
								aria-current={l.on ? 'page' : undefined}
							>
								{l.name}
							</a>
						{/each}
					</nav>
				{/if}
				<div class="flex justify-end">{@render actions()}</div>
			</div>
			{#if searchOpen}
				<div class="sf-drop border-t border-line bg-canvas px-4 py-3 sm:px-8">
					{@render search('mx-auto max-w-2xl', true)}
				</div>
			{/if}
		</header>
	{/if}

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

	<footer
		class="relative mt-24 {theme.id === 'studio'
			? 'bg-ink text-white'
			: theme.id === 'bazaar'
				? 'mt-28 bg-brand text-white'
				: theme.id === 'volt'
					? 'volt-foot bg-ink text-white'
					: theme.id === 'mahal'
						? 'mt-32 bg-brand-deep text-white'
						: 'border-t border-line bg-canvas text-ink'}"
	>
		{#if theme.id === 'mahal'}
			<span class="mahal-parapet" aria-hidden="true"></span>
		{/if}
		{#if theme.id === 'bazaar'}
			<svg
				class="absolute inset-x-0 -top-[23px] h-6 w-full text-brand"
				viewBox="0 0 1200 24"
				preserveAspectRatio="none"
				aria-hidden="true"
			>
				<path
					fill="currentColor"
					d="M0 24V12C50 12 50 0 100 0s50 12 100 12S250 0 300 0s50 12 100 12S450 0 500 0s50 12 100 12S650 0 700 0s50 12 100 12S850 0 900 0s50 12 100 12 50-12 100-12 50 12 100 12v12Z"
				/>
			</svg>
		{/if}
		<div
			class="mx-auto grid grid-cols-2 gap-x-6 gap-y-10 px-4 pt-16 pb-12 text-sm sm:px-8 lg:grid-cols-[1.4fr_1fr_1fr_1.2fr] {wideFrame
				? 'max-w-[110rem]'
				: 'max-w-7xl'}"
		>
			<div class="col-span-2 sm:col-span-1">
				{@render brand('md', theme.id !== 'lotus')}
				<p class="mt-4 max-w-xs leading-relaxed {fMute}">
					{#if settings.legalName && settings.legalName !== store.name}
						Sold by {settings.legalName}{settings.city ? `, ${settings.city}` : ''}.
					{:else if settings.city}
						Based in {settings.city}.
					{/if}
					Order online and pay securely. Every order comes with an invoice.
				</p>
			</div>
			<div>
				<p class={fHead}>Shop</p>
				<ul class="mt-4 space-y-2.5 {fMute}">
					<li><a href="/products" class={fLink}>All products</a></li>
					{#each categories.slice(0, 5) as c (c.id)}
						<li><a href="/products?category={c.slug}" class={fLink}>{c.name}</a></li>
					{/each}
					<li><a href="/products?sale=1" class={fLink}>On sale</a></li>
				</ul>
			</div>
			<div>
				<p class={fHead}>Help</p>
				<ul class="mt-4 space-y-2.5 {fMute}">
					<li>
						<a href={customer ? '/account' : '/account/login'} class={fLink}>Your orders</a>
					</li>
					<li><a href="/cart" class={fLink}>Cart</a></li>
					<li>
						<a href={customer ? '/account/details' : '/account/register'} class={fLink}>
							{customer ? 'Account details' : 'Create an account'}
						</a>
					</li>
					{#if referral}
						<li>
							<a href="/account/refer" class={fLink}>
								Refer a friend, get {formatRupees(referral.rewardPaise)}
							</a>
						</li>
					{/if}
					{#if settings.returnWindowDays}
						<li>Returns within {settings.returnWindowDays} days of delivery</li>
					{/if}
				</ul>
			</div>
			<div class="col-span-2 sm:col-span-1">
				<p class={fHead}>Contact</p>
				<ul class="mt-4 space-y-2.5 {fMute}">
					{#if settings.phone}
						<li>
							<a href="tel:+91{settings.phone}" class="{fLink} inline-flex items-center gap-2">
								<Icon name="call" size={16} /> +91 {settings.phone}
							</a>
						</li>
					{/if}
					{#if settings.supportEmail}
						<li>
							<a
								href="mailto:{settings.supportEmail}"
								class="{fLink} inline-flex max-w-full items-center gap-2"
							>
								<Icon name="mail" size={16} /><span class="truncate">{settings.supportEmail}</span>
							</a>
						</li>
					{/if}
				</ul>
				<p class="mt-6 flex items-center gap-1.5 text-xs font-medium {fMute}">
					<Icon name="lock" size={15} /> Secure payments by Razorpay
				</p>
				<ul class="mt-2.5 flex flex-wrap gap-1.5" aria-label="Ways to pay">
					{#each ['UPI', 'Cards', 'Netbanking', 'Wallets'] as m (m)}
						<li class="px-2 py-1 text-[11px] font-semibold {FOOTER_PAY[theme.id]}">
							{m}
						</li>
					{/each}
				</ul>
			</div>
		</div>

		<!-- The store's name, large -->
		<div class="overflow-hidden" aria-hidden="true">
			{#if theme.id === 'studio'}
				<p
					class="sf-wordmark mx-auto -mb-[0.16em] max-w-[110rem] px-4 text-center leading-[0.8] whitespace-nowrap text-white sm:px-8"
					style:font-size="clamp(1.5rem, {studioWord}, 18rem)"
				>
					{store.name}
				</p>
			{:else if theme.id === 'lotus'}
				<p
					class="mx-auto max-w-7xl truncate px-4 pb-4 text-center font-[family-name:var(--sf-display)] text-[clamp(3.2rem,13vw,10.5rem)] leading-[1] font-[300] tracking-[-0.05em] text-ink sm:px-8"
				>
					{store.name}<em class="text-brand-strong">.</em>
				</p>
			{:else if theme.id === 'volt'}
				<p
					class="volt-word mx-auto max-w-[110rem] truncate px-4 pb-2 text-center leading-none sm:px-8"
				>
					{store.name}
				</p>
			{:else if theme.id === 'mahal'}
				<MahalRule />
				<p
					class="mx-auto mt-5 max-w-[110rem] px-4 pb-8 text-center font-[family-name:var(--sf-display)] leading-none tracking-[0.06em] whitespace-nowrap text-[var(--sf-gilt)] uppercase"
					style:font-size="clamp(1.5rem, {mahalWord}, 9.5rem)"
				>
					{store.name}
				</p>
			{:else}
				<p
					class="mx-auto max-w-7xl truncate px-4 text-center font-[family-name:var(--sf-display)] text-[clamp(3rem,12vw,10rem)] leading-[1.05] font-extrabold tracking-[-0.03em] text-white/15 uppercase sm:px-8"
				>
					{store.name}
				</p>
			{/if}
		</div>

		<div class="border-t {theme.id === 'lotus' ? 'border-line' : 'border-white/15'}">
			<div
				class="mx-auto flex flex-wrap items-center justify-between gap-3 px-4 py-5 text-xs sm:px-8 {fMute} {theme.id ===
				'studio'
					? 'max-w-[110rem] tracking-[0.12em] uppercase'
					: wideFrame
						? 'max-w-[110rem]'
						: 'max-w-7xl'}"
			>
				<p>© {new Date().getFullYear()} {settings.legalName || store.name}</p>
				<p>
					Powered by Sympho<span
						class="font-semibold {theme.id === 'lotus' ? 'text-brand-strong' : 'text-white'}"
					>
						Kart
					</span>
				</p>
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

	/* Each theme's display face on page and section titles, on every page. */
	:global(.sf-root :is(h1, h2)) {
		font-family: var(--sf-display);
	}
	:global([data-store-theme='lotus'] :is(h1, h2)) {
		font-weight: 380;
		letter-spacing: -0.025em;
	}
	:global([data-store-theme='studio'] :is(h1, h2)) {
		font-weight: 720;
		font-stretch: 112%;
		letter-spacing: -0.035em;
		line-height: 0.98;
		text-transform: uppercase;
	}
	:global([data-store-theme='bazaar'] :is(h1, h2)) {
		font-weight: 800;
		letter-spacing: -0.015em;
	}
	:global([data-store-theme='volt'] :is(h1, h2)) {
		font-weight: 700;
		letter-spacing: -0.025em;
	}
	/* Marcellus has one weight; never fake a bold one. */
	:global([data-store-theme='mahal']) {
		font-synthesis: none;
	}
	:global([data-store-theme='mahal'] :is(h1, h2)) {
		font-weight: 400;
		letter-spacing: 0.01em;
	}

	/* Volt: the bar's and footer's corners are cut; links underline in green. */
	.volt-bar {
		clip-path: polygon(
			0.9rem 0,
			100% 0,
			100% calc(100% - 0.9rem),
			calc(100% - 0.9rem) 100%,
			0 100%,
			0 0.9rem
		);
	}
	.volt-bar :is(a, button):focus-visible {
		outline: 2px solid var(--sf-spark);
		outline-offset: -3px;
	}
	.volt-bar a[href='/cart']:focus-visible {
		outline-color: var(--color-ink);
	}
	.volt-link {
		background: linear-gradient(var(--sf-spark) 0 0) 0.75rem 100% / 0 3px no-repeat;
		transition:
			background-size 0.35s var(--ease-spring),
			color 0.2s;
	}
	.volt-link.is-on,
	.volt-link:hover {
		background-size: calc(100% - 1.5rem) 3px;
	}
	.volt-foot {
		clip-path: polygon(
			clamp(2rem, 6vw, 5rem) 0,
			100% 0,
			100% 100%,
			0 100%,
			0 clamp(2rem, 6vw, 5rem)
		);
	}
	.volt-word {
		font-family: var(--sf-display);
		font-size: clamp(3rem, 13vw, 13rem);
		font-weight: 700;
		letter-spacing: -0.04em;
		color: transparent;
		-webkit-text-stroke: 1.5px rgb(255 255 255 / 0.38);
	}

	/* Mahal: links underline in gold from the middle; a parapet tops the footer. */
	.mahal-link {
		background: linear-gradient(var(--sf-gold) 0 0) 50% calc(100% - 5px) / 0 1px no-repeat;
		transition:
			background-size 0.4s var(--ease-spring),
			color 0.2s;
	}
	.mahal-link.is-on,
	.mahal-link:hover {
		background-size: 100% 1px;
	}
	.mahal-parapet {
		position: absolute;
		inset: auto 0 calc(100% - 1px);
		height: 1.6rem;
		background: var(--color-brand-deep);
		mask: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='30' height='26' viewBox='0 0 30 26'%3E%3Cpath d='M0 26V22H3V13Q3 8 8 7Q11 5 15 0Q19 5 22 7Q27 8 27 13V22H30V26Z'/%3E%3C/svg%3E")
			50% 100% / auto 100% repeat-x;
	}

	/* Shared buttons (cart, checkout, product page) take the theme's shape. */
	:global(.sf-root :is(a, button).interactive.rounded-xl) {
		border-radius: var(--sf-button, 0.75rem);
	}
	.sf-wordmark {
		font-family: var(--sf-display);
		font-weight: 780;
		font-stretch: 120%;
		letter-spacing: -0.05em;
		text-transform: uppercase;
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
