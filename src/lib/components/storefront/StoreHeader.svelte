<script lang="ts">
	import { fly } from 'svelte/transition';
	import { cubicOut } from 'svelte/easing';
	import { page } from '$app/state';
	import { afterNavigate } from '$app/navigation';
	import Icon from '$lib/components/Icon.svelte';
	import type { Theme } from '$lib/storefront/themes';
	import Photo from './Photo.svelte';
	import StoreBrand from './StoreBrand.svelte';

	/**
	 * The storefront header, built differently for every theme. Lotus: a
	 * floating pill with serif links and a petal under the current one. Studio:
	 * a ruled masthead of cells that fill black. Bazaar: a stall, with a Browse
	 * button, a big search, photo chips and a striped awning. Volt: a dark
	 * control bar with cut corners. Mahal: the name on its own line, the links
	 * centred below it between small diamonds.
	 *
	 * In every theme "Shop" opens a panel with all the store's categories and
	 * their photos, "/" jumps to the search, and the header tightens on scroll
	 * without moving the page: it keeps its height and only its bar shrinks.
	 */
	type Category = { id: string; name: string; slug: string; count: number; image: string | null };
	let {
		store,
		theme,
		settings,
		categories,
		cartCount,
		customer,
		onmenu
	}: {
		store: { name: string };
		theme: Theme;
		settings: { logoUrl: string | null; logoWithName: boolean };
		categories: Category[];
		cartCount: number;
		customer: { name: string } | null;
		/** Open the menu drawer (phones and tablets). */
		onmenu: () => void;
	} = $props();

	const path = $derived(page.url.pathname as string);
	const params = $derived(path === '/products' ? page.url.searchParams : null);
	const q = $derived(params?.get('q') ?? '');
	const onSale = $derived(params?.get('sale') === '1');
	const active = $derived(params ? (params.get('category') ?? '') : null);
	const shopping = $derived(active === '' && !onSale);

	let scrollY = $state(0);
	const tight = $derived(scrollY > 12);

	let header = $state<HTMLElement>();
	let searchOpen = $state(false);
	let dropInput = $state<HTMLInputElement>();
	let barInput = $state<HTMLInputElement>();

	// The Shop panel opens by pointing at the button (mouse) or pressing it.
	let panel = $state(false);
	let pinned = false;
	let timer: ReturnType<typeof setTimeout> | undefined;
	function later(open: boolean, ms: number) {
		clearTimeout(timer);
		timer = setTimeout(() => {
			panel = open;
			if (open) searchOpen = false;
			else pinned = false;
		}, ms);
	}
	function close() {
		clearTimeout(timer);
		panel = pinned = false;
	}
	function pressShop() {
		clearTimeout(timer);
		if (panel && pinned) return close();
		panel = pinned = true;
		searchOpen = false;
	}
	/** Where the keyboard goes back to when the search closes. */
	let opener: HTMLElement | null = null;
	function toggleSearch() {
		close();
		opener = document.activeElement as HTMLElement | null;
		searchOpen = !searchOpen;
	}
	afterNavigate(() => {
		close();
		searchOpen = false;
	});
	$effect(() => {
		if (searchOpen) dropInput?.focus();
	});
	$effect(() => () => clearTimeout(timer));

	function onkeydown(e: KeyboardEvent) {
		if (e.key === 'Escape' && (panel || searchOpen)) {
			if (panel && header?.contains(document.activeElement))
				header.querySelector<HTMLElement>('[aria-controls="shop-panel"]')?.focus();
			if (searchOpen && header?.contains(document.activeElement)) opener?.focus();
			close();
			searchOpen = false;
		}
		const el = e.target as HTMLElement;
		if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return;
		if (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) return;
		e.preventDefault();
		if (barInput?.offsetParent) barInput.focus();
		else {
			toggleSearch();
		}
	}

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

	const links = $derived(
		categories.slice(0, 7).map((c) => ({
			href: `/products?category=${c.slug}`,
			name: c.name,
			on: active === c.slug
		}))
	);
	const firstName = $derived(customer ? customer.name.split(' ')[0] : null);
	const account = $derived(customer ? '/account' : '/account/login');
	const accountLabel = $derived(customer ? 'Your account' : 'Sign in');
	const badge = $derived(cartCount > 99 ? '99+' : String(cartCount));
	const cartLabel = $derived(`Cart, ${cartCount} item${cartCount === 1 ? '' : 's'}`);
</script>

<svelte:window bind:scrollY {onkeydown} />

{#snippet brand(light = false)}
	<!-- A long name gives way to the links beside it; Mahal has its own row for it. -->
	<a
		href="/"
		class="flex min-w-0 items-center {theme.id === 'mahal' ? '' : 'lg:max-w-[min(24rem,28vw)]'}"
		aria-label="{store.name} home"
	>
		<StoreBrand
			theme={theme.id}
			name={store.name}
			logoUrl={settings.logoUrl}
			withName={settings.logoWithName}
			size="lg"
			{light}
		/>
	</a>
{/snippet}

{#snippet menuButton()}
	<button type="button" class="hd-icon lg:!hidden" aria-label="Open menu" onclick={onmenu}>
		<Icon name="menu" size={23} />
	</button>
{/snippet}

{#snippet searchButton(cls = '')}
	<button
		type="button"
		class="hd-icon {cls}"
		aria-label="Search"
		aria-expanded={searchOpen}
		onclick={toggleSearch}
	>
		<Icon name={searchOpen ? 'close' : 'search'} size={22} />
	</button>
{/snippet}

{#snippet accountLink()}
	<a href={account} class="hd-icon hd-wide max-sm:!hidden" aria-label={accountLabel}>
		<Icon name="person" size={22} />
		<span class="max-xl:hidden">{firstName ?? 'Sign in'}</span>
	</a>
{/snippet}

{#snippet shopButton(cls: string, label = 'Shop', icon: string | null = null)}
	<button
		type="button"
		class={cls}
		class:is-on={panel || shopping}
		aria-expanded={panel}
		aria-controls="shop-panel"
		onclick={pressShop}
		onpointerenter={(e) => e.pointerType === 'mouse' && later(true, 90)}
	>
		{#if icon}<Icon name={icon} size={19} />{/if}
		{label}
		<Icon
			name="expand_more"
			size={18}
			class="transition-transform duration-300 {panel ? 'rotate-180' : ''}"
		/>
	</button>
{/snippet}

{#snippet categoryLinks(cls: string)}
	{#each links as l (l.href)}
		<a
			href={l.href}
			class={cls}
			class:is-on={l.on}
			aria-current={l.on ? 'page' : undefined}
			onpointerenter={() => panel && !pinned && later(false, 120)}
		>
			{l.name}
		</a>
	{/each}
{/snippet}

<!-- The search that drops down under the bar -->
{#snippet searchDrop()}
	{#if searchOpen}
		<div class="hd-drop" transition:fly={{ y: -8, duration: 200, easing: cubicOut }}>
			<div class="mx-auto w-full max-w-3xl">
				<form action="/products" method="GET" role="search" class="hd-field">
					<Icon name="search" size={22} class="text-ink-mute" />
					<input
						bind:this={dropInput}
						name="q"
						type="search"
						value={q}
						placeholder="Search for products"
						aria-label="Search products"
					/>
					<button type="submit" class="hd-go">Search</button>
				</form>
				{#if categories.length}
					<ul class="mt-3 flex flex-wrap items-center gap-2" aria-label="Categories">
						{#each categories.slice(0, 6) as c (c.id)}
							<li><a href="/products?category={c.slug}" class="hd-suggest">{c.name}</a></li>
						{/each}
					</ul>
				{/if}
			</div>
		</div>
	{/if}
{/snippet}

<!-- Every category, with its photo -->
{#snippet shopPanel()}
	{#if panel}
		<nav
			id="shop-panel"
			class="hd-panel"
			aria-label="All categories"
			onpointerenter={() => clearTimeout(timer)}
			transition:fly={{ y: -10, duration: 220, easing: cubicOut }}
		>
			<div class="hd-side">
				<a href="/products">All products <Icon name="arrow_forward" size={18} /></a>
				<a href="/products?sort=newest">New in <Icon name="arrow_forward" size={18} /></a>
				<a href="/products?sale=1">On sale <Icon name="arrow_forward" size={18} /></a>
			</div>
			<ul class="hd-tiles">
				{#each categories as c (c.id)}
					<li>
						<a href="/products?category={c.slug}" class="hd-tile" class:is-on={active === c.slug}>
							<span class="hd-pic">
								{#if c.image}
									<Photo src={c.image} loading="eager" round={theme.id === 'bazaar'} />
								{:else}
									<Icon name="category" size={24} class="text-ink-faint" />
								{/if}
							</span>
							<span class="min-w-0">
								<span class="hd-tile-name">{c.name}</span>
								<span class="block text-xs text-ink-mute tabular-nums">
									{c.count} product{c.count === 1 ? '' : 's'}
								</span>
							</span>
						</a>
					</li>
				{/each}
			</ul>
		</nav>
	{/if}
{/snippet}

<!-- svelte-ignore a11y_no_static_element_interactions -->
<header
	bind:this={header}
	class="vt-header hd hd-{theme.id}"
	class:is-tight={tight}
	class:has-chips={categories.length > 0}
	onpointerleave={(e) => e.pointerType === 'mouse' && panel && !pinned && later(false, 260)}
	onfocusout={(e) => {
		const to = e.relatedTarget as Node | null;
		if (panel && to && !header?.contains(to)) close();
	}}
>
	<div class="hd-bar">
		{#if theme.id === 'lotus'}
			<div class="flex min-w-0 items-center gap-1">
				{@render menuButton()}
				{@render brand()}
			</div>
			<nav class="lo-nav" aria-label="Shop">
				{@render shopButton('lo-link')}
				{@render categoryLinks('lo-link')}
			</nav>
			<nav class="flex items-center gap-1" aria-label="Your account and cart">
				{@render searchButton()}
				{@render accountLink()}
				<a href="/cart" class="lo-cart" aria-label={cartLabel}>
					<Icon name="shopping_bag" size={20} />
					<span class="max-sm:hidden">Cart</span>
					{#if cartCount > 0}<span class="lo-count" class:hd-bump={bump}>{badge}</span>{/if}
				</a>
			</nav>
		{:else if theme.id === 'studio'}
			<div class="st-brand">
				{@render menuButton()}
				{@render brand()}
			</div>
			<nav class="st-nav" aria-label="Shop">
				{@render shopButton('st-cell')}
				{@render categoryLinks('st-cell')}
			</nav>
			<nav class="flex shrink-0" aria-label="Your account and cart">
				<button
					type="button"
					class="st-cell"
					aria-label="Search"
					aria-expanded={searchOpen}
					onclick={toggleSearch}
				>
					<Icon name={searchOpen ? 'close' : 'search'} size={19} />
					<span class="max-xl:hidden">Search</span>
				</button>
				<a href={account} class="st-cell max-sm:!hidden" aria-label={accountLabel}>
					<Icon name="person" size={19} />
					<span class="max-xl:hidden">{firstName ?? 'Sign in'}</span>
				</a>
				<a href="/cart" class="st-cell st-cart" aria-label={cartLabel}>
					<Icon name="shopping_bag" size={18} class="sm:!hidden" />
					<span class="max-sm:hidden">Cart</span>
					<span class="tabular-nums" class:hd-bump={bump}>({badge})</span>
				</a>
			</nav>
		{:else if theme.id === 'bazaar'}
			<div class="bz-row">
				{@render menuButton()}
				{@render brand()}
				{@render shopButton('bz-btn bz-browse', 'Browse', 'grid_view')}
				<form action="/products" method="GET" role="search" class="bz-search">
					<Icon name="search" size={20} class="text-ink-mute" />
					<input
						bind:this={barInput}
						name="q"
						type="search"
						value={q}
						placeholder="Search for products"
						aria-label="Search products"
					/>
					<button type="submit" aria-label="Search"><Icon name="arrow_forward" size={19} /></button>
				</form>
				<nav class="ml-auto flex items-center gap-2 md:ml-0" aria-label="Your account and cart">
					{@render accountLink()}
					<a href="/cart" class="bz-btn bz-cart" aria-label={cartLabel}>
						<Icon name="shopping_bag" size={20} />
						<span class="max-lg:hidden">Cart</span>
						<span class="bz-count" class:hd-bump={bump}>{badge}</span>
					</a>
				</nav>
			</div>
			{#if categories.length}
				<nav class="bz-chips" aria-label="Categories">
					<div>
						<a
							href="/products"
							class="bz-chip"
							class:is-on={shopping}
							aria-current={shopping ? 'page' : undefined}
						>
							<span class="bz-dot bg-ink text-white"><Icon name="apps" size={16} /></span>
							Shop all
						</a>
						<a
							href="/products?sale=1"
							class="bz-chip"
							class:is-on={onSale}
							aria-current={onSale ? 'page' : undefined}
						>
							<span class="bz-dot bg-[var(--sf-marigold)] text-ink">
								<Icon name="sell" size={15} />
							</span>
							On sale
						</a>
						{#each categories as c (c.id)}
							<a
								href="/products?category={c.slug}"
								class="bz-chip"
								class:is-on={active === c.slug}
								aria-current={active === c.slug ? 'page' : undefined}
							>
								<span class="bz-dot bg-surface text-ink-mute">
									{#if c.image}
										<Photo src={c.image} round />
									{:else}
										<Icon name="category" size={15} />
									{/if}
								</span>
								{c.name}
							</a>
						{/each}
					</div>
				</nav>
			{/if}
			<span class="bz-awning" aria-hidden="true"></span>
		{:else if theme.id === 'volt'}
			<div class="vo-bar">
				{@render menuButton()}
				{@render brand(true)}
				<span class="vo-slash" aria-hidden="true"></span>
				<nav class="vo-nav" aria-label="Shop">
					{@render shopButton('vo-link', 'Shop', 'grid_view')}
					{@render categoryLinks('vo-link')}
				</nav>
				<form action="/products" method="GET" role="search" class="vo-search">
					<Icon name="search" size={19} class="opacity-70" />
					<input
						bind:this={barInput}
						name="q"
						type="search"
						value={q}
						placeholder="Search for products"
						aria-label="Search products"
					/>
					<kbd aria-hidden="true">/</kbd>
				</form>
				<nav
					class="ml-auto flex shrink-0 items-center self-stretch xl:ml-0"
					aria-label="Your account and cart"
				>
					{@render searchButton('xl:!hidden')}
					{@render accountLink()}
					<a href="/cart" class="vo-cart" aria-label={cartLabel}>
						<Icon name="shopping_bag" size={21} />
						<span class="max-lg:hidden">Cart</span>
						<span class="tabular-nums" class:hd-bump={bump}>{badge}</span>
					</a>
				</nav>
			</div>
		{:else}
			<div class="ma-top">
				<div class="flex items-center">
					{@render menuButton()}
					<button type="button" class="ma-search" aria-expanded={searchOpen} onclick={toggleSearch}>
						<Icon name={searchOpen ? 'close' : 'search'} size={20} />
						Search
					</button>
				</div>
				<div class="flex max-w-[46vw] min-w-0 justify-center">{@render brand()}</div>
				<nav class="flex items-center justify-end" aria-label="Your account and cart">
					{@render searchButton('lg:!hidden')}
					{@render accountLink()}
					<a href="/cart" class="hd-icon hd-wide relative" aria-label={cartLabel}>
						<span class="relative grid">
							<Icon name="shopping_bag" size={22} />
							{#if cartCount > 0}<span class="ma-count" class:hd-bump={bump}>{badge}</span>{/if}
						</span>
						<span class="max-xl:hidden" class:ml-1.5={cartCount > 0}>Bag</span>
					</a>
				</nav>
			</div>
			<nav class="ma-nav" aria-label="Shop">
				{@render shopButton('ma-link', 'Collections')}
				{@render categoryLinks('ma-link')}
			</nav>
		{/if}
		{@render shopPanel()}
		{@render searchDrop()}
	</div>
</header>

<style>
	/* The header keeps its height while its bar tightens, so scrolling never
	   makes the page jump. Only the bar itself takes clicks. */
	.hd {
		--bar: 4.5rem;
		position: sticky;
		top: 0;
		z-index: 40;
		height: 4.5rem;
		pointer-events: none;
	}
	.hd-bar {
		position: relative;
		pointer-events: auto;
		transition:
			background-color 0.3s,
			box-shadow 0.3s,
			height 0.35s var(--ease-spring);
	}

	.hd-icon {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 0.4rem;
		flex: none;
		min-width: 2.75rem;
		height: 2.75rem;
		border-radius: var(--sf-button);
		color: var(--color-ink-soft);
		font-size: 0.875rem;
		font-weight: 500;
		white-space: nowrap;
		transition:
			background-color 0.2s,
			color 0.2s;
	}
	.hd-icon:hover {
		background: var(--color-surface-2);
		color: var(--color-ink);
	}
	@media (min-width: 1280px) {
		.hd-wide {
			padding-inline: 0.8rem;
		}
	}
	.hd-bump {
		display: inline-block;
		animation: hd-bump 0.6s var(--ease-spring);
	}
	@keyframes hd-bump {
		30% {
			transform: scale(1.35);
		}
		60% {
			transform: scale(0.92);
		}
	}

	/* ---- Fields, and the search that drops down ---- */
	.hd input {
		flex: 1;
		min-width: 0;
		height: 100%;
		padding: 0;
		border: 0;
		background: transparent;
		color: inherit;
		font-size: 1rem;
	}
	.hd input:focus {
		outline: none;
		box-shadow: none;
	}
	.hd input::placeholder {
		color: var(--color-ink-mute);
		opacity: 1;
	}
	.hd-drop {
		position: absolute;
		inset: 100% 0 auto;
		padding: 1.1rem 1rem 1.25rem;
		background: var(--color-surface);
		border-block: 1px solid var(--color-line);
		box-shadow: 0 30px 50px -34px rgb(18 22 20 / 0.45);
	}
	.hd-field {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		height: 3.25rem;
		padding: 0 0.35rem 0 1.1rem;
		border: 1.5px solid var(--color-line-2);
		border-radius: var(--sf-button);
	}
	.hd-field:focus-within {
		border-color: var(--color-brand);
		box-shadow: 0 0 0 4px color-mix(in srgb, var(--color-brand) 14%, transparent);
	}
	.hd-go {
		height: 2.5rem;
		padding-inline: 1.25rem;
		border-radius: var(--sf-button);
		background: var(--color-brand);
		color: #fff;
		font-size: 0.875rem;
		font-weight: 600;
	}
	.hd-go:hover {
		background: var(--color-brand-mid);
	}
	.hd-suggest {
		display: inline-flex;
		align-items: center;
		height: 2.1rem;
		padding-inline: 0.9rem;
		border: 1px solid var(--color-line-2);
		border-radius: var(--sf-button);
		font-size: 0.8125rem;
		color: var(--color-ink-soft);
	}
	.hd-suggest:hover {
		border-color: var(--color-ink);
		color: var(--color-ink);
	}

	/* ---- The Shop panel ---- */
	.hd-panel {
		position: absolute;
		inset: calc(100% + 0.5rem) 0 auto;
		display: none;
		grid-template-columns: 14.5rem minmax(0, 1fr);
		gap: 1.75rem;
		max-height: calc(100dvh - 10rem);
		overflow-y: auto;
		overscroll-behavior: contain;
		padding: 1.5rem;
		background: var(--color-surface);
		border: 1px solid var(--color-line);
		border-radius: var(--sf-radius);
		color: var(--color-ink);
		box-shadow: 0 40px 70px -36px rgb(18 22 20 / 0.5);
	}
	@media (min-width: 1024px) {
		.hd-panel {
			display: grid;
		}
	}
	.hd-side {
		display: flex;
		flex-direction: column;
		gap: 0.15rem;
		padding-right: 1.5rem;
		border-right: 1px solid var(--color-line);
		font-family: var(--sf-display);
		font-size: 1.15rem;
	}
	.hd-side a {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 0.55rem 0.75rem;
		border-radius: var(--sf-radius-sm);
		transition: background-color 0.2s;
	}
	.hd-side a:hover {
		background: var(--color-surface-2);
	}
	.hd-tiles {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(12.5rem, 1fr));
		gap: 0.4rem;
		align-content: start;
	}
	.hd-tile {
		display: flex;
		align-items: center;
		gap: 0.85rem;
		padding: 0.5rem;
		border-radius: var(--sf-radius-sm);
		transition: background-color 0.2s;
	}
	.hd-tile:hover,
	.hd-tile.is-on {
		background: var(--color-surface-2);
	}
	.hd-pic {
		position: relative;
		display: grid;
		place-items: center;
		flex: none;
		width: 3.75rem;
		height: 3.75rem;
		overflow: hidden;
		border-radius: var(--sf-radius-sm);
		background: var(--color-surface-2);
		box-shadow: 0 0 0 1px var(--color-line);
	}
	.hd-tile-name {
		display: block;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		font-size: 0.9375rem;
		font-weight: 550;
	}

	/* ---- Lotus: a floating pill ---- */
	.hd-lotus {
		height: 5.25rem;
		padding: 0.75rem 0.75rem 0;
	}
	.hd-lotus .hd-bar {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto;
		align-items: center;
		gap: 1rem;
		max-width: 78rem;
		height: 4.25rem;
		margin-inline: auto;
		padding: 0 0.75rem 0 1rem;
		border-radius: 999px;
		background: color-mix(in srgb, var(--color-surface) 92%, transparent);
		box-shadow: 0 0 0 1px var(--color-line);
	}
	.hd-lotus.is-tight .hd-bar {
		height: 3.6rem;
		background: color-mix(in srgb, var(--color-surface) 97%, transparent);
		box-shadow:
			0 0 0 1px var(--color-line),
			0 18px 40px -24px rgb(31 58 39 / 0.45);
	}
	.lo-nav {
		display: none;
	}
	.lo-link {
		position: relative;
		display: inline-flex;
		align-items: center;
		gap: 0.15rem;
		height: 2.75rem;
		padding-inline: 0.95rem;
		font-family: var(--sf-display);
		font-size: 1.04rem;
		white-space: nowrap;
		color: var(--color-ink-soft);
		transition: color 0.25s;
	}
	.lo-link::after {
		content: '';
		position: absolute;
		bottom: 0.15rem;
		left: calc(50% - 0.22rem);
		width: 0.44rem;
		height: 0.44rem;
		border-radius: 0 100%;
		background: var(--color-brand);
		rotate: -45deg;
		scale: 0;
		transition: scale 0.4s var(--ease-spring);
	}
	.lo-link:hover,
	.lo-link.is-on {
		color: var(--color-brand-ink);
	}
	.lo-link:hover::after,
	.lo-link.is-on::after {
		scale: 1;
	}
	.lo-cart {
		display: inline-flex;
		align-items: center;
		gap: 0.5rem;
		height: 2.75rem;
		margin-left: 0.25rem;
		padding-inline: 1rem;
		border-radius: 999px;
		background: var(--color-brand);
		color: #fff;
		font-size: 0.875rem;
		font-weight: 500;
		transition: background-color 0.25s;
	}
	.lo-cart:hover {
		background: var(--color-brand-deep);
	}
	.lo-count {
		display: grid;
		place-items: center;
		min-width: 1.3rem;
		height: 1.3rem;
		padding-inline: 0.3rem;
		border-radius: 999px;
		background: #fff;
		color: var(--color-brand-ink);
		font-size: 0.72rem;
		font-weight: 650;
		font-variant-numeric: tabular-nums;
	}
	.hd-lotus .hd-drop {
		inset: calc(100% + 0.5rem) 0 auto;
		border: 1px solid var(--color-line);
		border-radius: var(--sf-radius);
	}
	@media (min-width: 1024px) {
		.hd-lotus .hd-bar {
			grid-template-columns: auto minmax(0, 1fr) auto;
			padding-left: 1.25rem;
		}
		.lo-nav {
			display: flex;
			flex-wrap: wrap;
			justify-content: center;
			height: 2.75rem;
			overflow: hidden;
		}
	}

	/* ---- Studio: ruled cells that fill black ---- */
	.hd-studio.is-tight {
		--bar: 3.5rem;
	}
	.hd-studio .hd-bar {
		display: flex;
		height: var(--bar);
		border-bottom: 1px solid var(--color-ink);
		background: var(--color-canvas);
	}
	.st-brand {
		display: flex;
		align-items: center;
		gap: 0.25rem;
		min-width: 0;
		margin-right: auto;
		padding-inline: 0.5rem 1rem;
	}
	.st-nav {
		display: none;
	}
	.st-cell {
		position: relative;
		isolation: isolate;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 0.45rem;
		min-width: 3.25rem;
		height: calc(var(--bar) - 1px);
		padding-inline: 1rem;
		overflow: hidden;
		border-left: 1px solid var(--color-ink);
		font-size: 0.7rem;
		font-weight: 650;
		letter-spacing: 0.15em;
		text-transform: uppercase;
		white-space: nowrap;
		color: var(--color-ink);
		transition:
			color 0.25s,
			height 0.35s var(--ease-spring);
	}
	.st-cell::before {
		content: '';
		position: absolute;
		inset: 0;
		z-index: -1;
		background: var(--color-ink);
		translate: 0 101%;
		transition: translate 0.45s var(--ease-spring);
	}
	.st-cell:hover,
	.st-cell:focus-visible,
	.st-cell.is-on {
		color: #fff;
	}
	.st-cell:hover::before,
	.st-cell:focus-visible::before,
	.st-cell.is-on::before {
		translate: 0 0;
	}
	.st-cart {
		background: var(--color-ink);
		color: #fff;
	}
	.st-cart::before {
		background: #fff;
	}
	.st-cart:is(:hover, :focus-visible) {
		color: var(--color-ink);
	}
	@media (min-width: 640px) {
		.st-cell {
			padding-inline: 1.25rem;
		}
	}
	@media (min-width: 1024px) {
		.st-brand {
			margin-right: 0;
			padding-inline: 2rem;
		}
		.st-nav {
			display: flex;
			flex: 1;
			flex-wrap: wrap;
			min-width: 0;
			height: calc(var(--bar) - 1px);
			overflow: hidden;
		}
	}
	.hd-studio .hd-panel {
		top: 100%;
		padding: 1.75rem 2rem 2rem;
		border: 0;
		border-bottom: 1px solid var(--color-ink);
	}
	.hd-studio .hd-tile-name {
		font-size: 0.78rem;
		font-weight: 650;
		letter-spacing: 0.08em;
		text-transform: uppercase;
	}
	.hd-studio .hd-side {
		font-size: 1.05rem;
		font-weight: 740;
		font-stretch: 112%;
		letter-spacing: -0.02em;
		text-transform: uppercase;
	}

	/* ---- Bazaar: a stall with an awning ---- */
	.hd-bazaar {
		height: 7.6rem;
	}
	.hd-bazaar .hd-bar {
		background: var(--color-canvas);
	}
	.hd-bazaar .hd-bar::after {
		content: '';
		position: absolute;
		inset: 100% 0 auto;
		height: 2px;
		background: var(--color-ink);
	}
	.hd-bazaar.is-tight .hd-bar {
		box-shadow: 0 16px 30px -18px rgb(43 26 16 / 0.4);
	}
	.bz-row,
	.bz-chips > div {
		max-width: 80rem;
		margin-inline: auto;
		padding-inline: 1rem;
	}
	.bz-row {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.6rem 0.5rem;
		padding-block: 0.7rem 0.65rem;
	}
	.bz-row > a {
		max-width: 46vw;
	}
	.bz-search {
		order: 9;
		display: flex;
		align-items: center;
		gap: 0.6rem;
		flex: 1 1 100%;
		height: 2.9rem;
		padding: 0 0.28rem 0 1rem;
		border: 2px solid var(--color-ink);
		border-radius: 999px;
		background: var(--color-surface);
		transition: box-shadow 0.25s;
	}
	.bz-search:focus-within {
		box-shadow: 0 0 0 4px color-mix(in srgb, var(--sf-marigold) 55%, transparent);
	}
	.bz-search button {
		display: grid;
		place-items: center;
		flex: none;
		width: 2.2rem;
		height: 2.2rem;
		border-radius: 999px;
		background: var(--color-brand);
		color: #fff;
		transition: rotate 0.3s var(--ease-spring);
	}
	.bz-search button:hover {
		rotate: -45deg;
	}
	.bz-btn {
		display: inline-flex;
		align-items: center;
		gap: 0.5rem;
		flex: none;
		height: 2.75rem;
		padding-inline: 1rem;
		border: 2px solid var(--color-ink);
		border-radius: 999px;
		font-size: 0.9375rem;
		font-weight: 700;
		white-space: nowrap;
		color: var(--color-ink);
		box-shadow: 0 3px 0 0 var(--color-ink);
		transition:
			translate 0.15s,
			box-shadow 0.15s;
	}
	.bz-btn:hover {
		translate: 0 -1px;
		box-shadow: 0 4px 0 0 var(--color-ink);
	}
	.bz-btn:active {
		translate: 0 3px;
		box-shadow: none;
	}
	.bz-browse {
		display: none;
		background: var(--sf-marigold);
	}
	.bz-cart {
		padding-inline: 0.85rem 0.45rem;
		background: var(--color-brand);
		color: #fff;
	}
	.bz-count {
		display: grid;
		place-items: center;
		min-width: 1.6rem;
		height: 1.6rem;
		padding-inline: 0.35rem;
		border-radius: 999px;
		background: #fff;
		color: var(--color-ink);
		font-size: 0.8rem;
		font-variant-numeric: tabular-nums;
	}
	.bz-chips {
		display: none;
	}
	.bz-chip {
		display: inline-flex;
		align-items: center;
		gap: 0.5rem;
		flex: none;
		height: 2.35rem;
		padding: 0 0.95rem 0 0.25rem;
		border-radius: 999px;
		font-size: 0.875rem;
		font-weight: 650;
		white-space: nowrap;
		color: var(--color-ink-soft);
		transition:
			background-color 0.2s,
			color 0.2s;
	}
	.bz-chip:hover {
		background: var(--color-surface-3);
		color: var(--color-ink);
	}
	.bz-chip.is-on {
		background: var(--color-ink);
		color: #fff;
	}
	.bz-dot {
		position: relative;
		display: grid;
		place-items: center;
		flex: none;
		width: 1.85rem;
		height: 1.85rem;
		overflow: hidden;
		border-radius: 999px;
		box-shadow: 0 0 0 1.5px var(--color-line-2);
		transition: scale 0.35s var(--ease-spring);
	}
	.bz-chip:hover .bz-dot {
		scale: 1.12;
	}
	/* Striped scallops hang below the bar. */
	.bz-awning {
		position: absolute;
		inset: 100% 0 auto;
		height: 0.85rem;
		background: repeating-linear-gradient(90deg, var(--color-brand) 0 1.6rem, #fff 1.6rem 3.2rem);
		mask: radial-gradient(0.8rem 0.83rem at 0.8rem 0, #000 97%, transparent) 0 0 / 1.6rem 100%
			repeat-x;
		pointer-events: none;
	}
	.hd-bazaar .hd-panel {
		top: calc(100% + 1.25rem);
		right: max(2rem, (100% - 76rem) / 2);
		left: max(2rem, (100% - 76rem) / 2);
		border: 2px solid var(--color-ink);
		box-shadow: 6px 6px 0 0 var(--color-ink);
	}
	.hd-bazaar .hd-pic {
		border-radius: 999px;
	}
	.hd-bazaar .hd-side {
		font-weight: 700;
	}
	@media (min-width: 768px) {
		.hd-bazaar {
			height: 4.25rem;
		}
		.hd-bazaar.has-chips {
			height: 7.25rem;
		}
		.bz-row,
		.bz-chips > div {
			padding-inline: 2rem;
		}
		.bz-row {
			flex-wrap: nowrap;
			gap: 1.1rem;
			padding-block: 0.7rem;
		}
		.bz-row > a {
			max-width: 15rem;
		}
		.bz-search {
			order: 0;
			flex: 1;
		}
		/* The chips fold away once the page scrolls; Browse still has them all. */
		.bz-chips {
			display: block;
			overflow: hidden;
			height: 3rem;
			transition:
				height 0.35s var(--ease-spring),
				opacity 0.2s,
				visibility 0.35s;
		}
		.bz-chips > div {
			display: flex;
			justify-content: safe center;
			gap: 0.35rem;
			overflow-x: auto;
			padding-block: 0.1rem 0.5rem;
			scrollbar-width: none;
		}
		.hd-bazaar.is-tight .bz-chips {
			height: 0;
			opacity: 0;
			visibility: hidden;
		}
	}
	@media (min-width: 1024px) {
		.bz-browse {
			display: inline-flex;
		}
	}

	/* ---- Volt: a control bar with cut corners ---- */
	.hd-volt {
		height: 5rem;
		padding: 0.5rem 0.5rem 0;
	}
	.hd-volt .hd-bar {
		max-width: 110rem;
		margin-inline: auto;
	}
	.vo-bar {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		height: 4.25rem;
		padding-left: 0.75rem;
		background: var(--color-ink);
		color: #fff;
		clip-path: polygon(
			0.9rem 0,
			100% 0,
			100% calc(100% - 0.9rem),
			calc(100% - 0.9rem) 100%,
			0 100%,
			0 0.9rem
		);
		transition: height 0.35s var(--ease-spring);
	}
	.hd-volt.is-tight .vo-bar {
		height: 3.5rem;
	}
	.vo-bar :is(a, button):focus-visible {
		outline: 2px solid var(--sf-spark);
		outline-offset: -3px;
	}
	.vo-slash,
	.vo-nav,
	.vo-search {
		display: none;
	}
	.vo-link {
		position: relative;
		display: inline-flex;
		align-items: center;
		gap: 0.4rem;
		height: 2.75rem;
		padding-inline: 0.85rem;
		font-family: var(--sf-display);
		font-size: 0.97rem;
		font-weight: 550;
		white-space: nowrap;
		color: rgb(255 255 255 / 0.8);
		background: linear-gradient(var(--sf-spark) 0 0) 0 100% / 0 3px no-repeat;
		transition:
			background-size 0.35s var(--ease-spring),
			color 0.2s;
	}
	.vo-link:hover,
	.vo-link.is-on {
		color: #fff;
		background-size: 100% 3px;
	}
	.vo-bar .hd-icon {
		color: rgb(255 255 255 / 0.85);
	}
	.vo-bar .hd-icon:hover {
		background: rgb(255 255 255 / 0.1);
		color: #fff;
	}
	.vo-search {
		align-items: center;
		gap: 0.6rem;
		flex: none;
		width: 17rem;
		height: 2.75rem;
		padding-inline: 0.85rem 0.6rem;
		background: rgb(255 255 255 / 0.1);
		transition:
			background-color 0.2s,
			color 0.2s;
	}
	.vo-search:hover {
		background: rgb(255 255 255 / 0.15);
	}
	.vo-search:focus-within {
		background: #fff;
		color: var(--color-ink);
	}
	.vo-search input {
		font-size: 0.875rem;
	}
	.vo-search input::placeholder {
		color: currentColor;
		opacity: 0.75;
	}
	.vo-search kbd {
		display: grid;
		place-items: center;
		width: 1.5rem;
		height: 1.5rem;
		border: 1px solid rgb(255 255 255 / 0.35);
		font-family: var(--sf-display);
		font-size: 0.8rem;
	}
	.vo-search:focus-within kbd {
		visibility: hidden;
	}
	.vo-cart {
		display: inline-flex;
		align-items: center;
		gap: 0.55rem;
		align-self: stretch;
		margin-left: 0.5rem;
		padding-inline: 1.25rem 1.4rem;
		background: var(--sf-spark);
		color: var(--color-ink);
		font-family: var(--sf-display);
		font-size: 1rem;
		font-weight: 700;
		transition: background-color 0.2s;
	}
	.vo-cart:hover {
		background: #fff;
	}
	.vo-bar .vo-cart:focus-visible {
		outline-color: var(--color-ink);
	}
	.hd-volt .hd-panel {
		border: 0;
		border-top: 3px solid var(--color-brand);
		border-radius: 0;
	}
	.hd-volt .hd-tile-name {
		font-family: var(--sf-display);
		font-size: 1.02rem;
		font-weight: 600;
	}
	@media (min-width: 640px) {
		.hd-volt {
			padding-inline: 1.5rem;
		}
	}
	@media (min-width: 1024px) {
		.vo-bar {
			gap: 0.75rem;
			padding-left: 1.4rem;
		}
		.vo-slash {
			display: block;
			flex: none;
			width: 2px;
			height: 1.75rem;
			margin-inline: 0.5rem 0.25rem;
			background: var(--sf-spark);
			rotate: 18deg;
		}
		.vo-nav {
			display: flex;
			flex: 1;
			flex-wrap: wrap;
			min-width: 0;
			height: 2.75rem;
			overflow: hidden;
		}
	}
	@media (min-width: 1280px) {
		.vo-search {
			display: flex;
		}
	}

	/* ---- Mahal: the name above, the links below ---- */
	.hd-mahal .hd-bar {
		border-bottom: 4px double var(--sf-gold);
		background: var(--color-canvas);
	}
	.hd-mahal.is-tight .hd-bar {
		box-shadow: 0 18px 34px -24px rgb(77 10 31 / 0.5);
	}
	.ma-top {
		display: grid;
		grid-template-columns: 1fr auto 1fr;
		align-items: center;
		gap: 0.5rem;
		max-width: 110rem;
		height: calc(4.5rem - 4px);
		margin-inline: auto;
		padding-inline: 0.5rem;
		transition: height 0.35s var(--ease-spring);
	}
	.hd-mahal.is-tight .ma-top {
		height: 3.4rem;
	}
	.hd-mahal .hd-icon:hover {
		background: none;
		color: var(--color-brand);
	}
	.ma-search,
	.ma-nav {
		display: none;
	}
	.ma-count {
		position: absolute;
		top: -0.35rem;
		right: -0.5rem;
		display: grid;
		place-items: center;
		min-width: 1.1rem;
		height: 1.1rem;
		padding-inline: 0.25rem;
		border-radius: 999px;
		background: var(--color-brand);
		color: #fff;
		font-size: 0.66rem;
		font-weight: 600;
		font-variant-numeric: tabular-nums;
	}
	.ma-link {
		position: relative;
		display: inline-flex;
		align-items: center;
		gap: 0.25rem;
		height: 2.9rem;
		padding-inline: 1.35rem;
		font-family: var(--sf-display);
		font-size: 1rem;
		letter-spacing: 0.04em;
		white-space: nowrap;
		color: var(--color-ink-soft);
		background: linear-gradient(var(--sf-gold) 0 0) 50% calc(100% - 0.6rem) / 0 1px no-repeat;
		transition:
			background-size 0.4s var(--ease-spring),
			color 0.2s;
	}
	.ma-link:hover,
	.ma-link.is-on {
		color: var(--color-brand);
		background-size: calc(100% - 2.7rem) 1px;
	}
	.ma-link + .ma-link::before {
		content: '';
		position: absolute;
		left: -0.16rem;
		width: 0.32rem;
		height: 0.32rem;
		background: var(--sf-gold);
		rotate: 45deg;
	}
	@media (min-width: 1024px) {
		.hd-mahal {
			height: 7.4rem;
		}
		.ma-top {
			padding-inline: 2rem;
		}
		.ma-search {
			display: inline-flex;
			align-items: center;
			gap: 0.5rem;
			width: 13rem;
			height: 2.5rem;
			border-bottom: 1px solid var(--color-line-2);
			font-size: 0.875rem;
			color: var(--color-ink-mute);
			transition:
				border-color 0.25s,
				color 0.25s;
		}
		.ma-search:is(:hover, [aria-expanded='true']) {
			border-color: var(--sf-gold);
			color: var(--color-brand);
		}
		.ma-nav {
			display: flex;
			flex-wrap: wrap;
			justify-content: center;
			max-width: 80rem;
			height: 2.9rem;
			margin-inline: auto;
			padding-inline: 2rem;
			overflow: hidden;
		}
	}
	.hd-mahal .hd-panel {
		top: calc(100% + 4px);
		right: max(2rem, (100% - 76rem) / 2);
		left: max(2rem, (100% - 76rem) / 2);
		border-color: var(--sf-gold);
		outline: 1px solid var(--sf-gold);
		outline-offset: -6px;
	}
	.hd-mahal .hd-tile-name {
		font-family: var(--sf-display);
		font-size: 1.05rem;
		font-weight: 400;
	}
	.hd-mahal .hd-pic {
		height: 4.6rem;
		border-radius: 999px 999px 0 0;
		box-shadow: 0 0 0 1px var(--sf-gold);
	}

	@media (prefers-reduced-motion: reduce) {
		.hd *,
		.hd *::before,
		.hd *::after {
			transition-duration: 0s;
			animation: none;
		}
	}
</style>
