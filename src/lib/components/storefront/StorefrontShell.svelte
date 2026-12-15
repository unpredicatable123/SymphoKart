<script lang="ts">
	import type { Snippet } from 'svelte';
	import { page } from '$app/state';
	import Icon from '$lib/components/Icon.svelte';
	import { formatINR } from '$lib/format';
	import { themeStyle, type Theme } from '$lib/storefront/themes';

	/**
	 * The storefront frame for every theme (design.md §5.3, always light):
	 * header with search, cart and account; footer with the seller's details.
	 * The theme re-points the brand tokens and picks the header layout.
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
		};
		categories: { id: string; name: string; slug: string }[];
		/** The merchant's own bar text (Home page settings); shown on every theme. */
		announcement?: string | null;
		cartCount: number;
		customer: { name: string } | null;
		preview: boolean;
		children: Snippet;
	} = $props();

	const q = $derived(
		(page.url.pathname as string) === '/products' ? (page.url.searchParams.get('q') ?? '') : ''
	);

	const offer = $derived(
		settings.shippingFeePaise === 0
			? 'Free delivery on every order'
			: settings.freeShippingOverPaise != null
				? `Free delivery on orders over ${formatINR(settings.freeShippingOverPaise)}`
				: null
	);
</script>

{#snippet search(cls: string)}
	<form action="/products" method="GET" role="search" class={cls}>
		<label
			class="flex h-10 w-full items-center gap-2 rounded-xl border border-line-2 bg-surface px-3 focus-within:border-brand"
		>
			<Icon name="search" size={18} class="text-ink-mute" />
			<span class="sr-only">Search products</span>
			<input
				name="q"
				type="search"
				value={q}
				placeholder="Search products"
				class="h-full min-w-0 flex-1 border-0 bg-transparent p-0 text-sm text-ink placeholder:text-ink-faint focus:ring-0"
			/>
		</label>
	</form>
{/snippet}

{#snippet actions()}
	<nav class="flex items-center gap-1" aria-label="Your account and cart">
		<a
			href={customer ? '/account' : '/account/login'}
			class="interactive flex h-10 items-center gap-1.5 rounded-xl px-2.5 text-sm font-medium text-ink-soft hover:bg-surface-2 hover:text-ink"
		>
			<Icon name="person" size={20} />
			<span class="hidden sm:inline">{customer ? customer.name.split(' ')[0] : 'Sign in'}</span>
		</a>
		<a
			href="/cart"
			class="interactive relative flex h-10 items-center gap-1.5 rounded-xl px-2.5 text-sm font-medium text-ink-soft hover:bg-surface-2 hover:text-ink"
			aria-label={`Cart, ${cartCount} item${cartCount === 1 ? '' : 's'}`}
		>
			<Icon name="shopping_bag" size={20} />
			<span class="hidden sm:inline">Cart</span>
			{#if cartCount > 0}
				<span
					class="grid h-5 min-w-5 place-items-center rounded-full bg-brand px-1.5 text-[11px] font-semibold text-white tabular-nums"
				>
					{cartCount > 99 ? '99+' : cartCount}
				</span>
			{/if}
		</a>
	</nav>
{/snippet}

<div
	class="flex min-h-dvh flex-col bg-canvas text-ink"
	style={themeStyle(theme)}
	data-store-theme={theme.id}
>
	<a
		href="#main-content"
		class="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-surface focus:px-3 focus:py-2"
	>
		Skip to content
	</a>

	{#if preview}
		<div class="bg-ink px-4 py-2 text-center text-xs text-on-dark">
			<Icon name="visibility" size={14} class="mr-1 align-[-2px]" />
			Preview: only you can see this store.
			<a href="/admin/settings/storefront" class="font-semibold underline underline-offset-2">
				Publish it
			</a> when you are ready.
		</div>
	{/if}

	{#if announcement}
		<div class="bg-brand px-4 py-1.5 text-center text-xs font-medium text-white">
			{announcement}
		</div>
	{:else if theme.announcement && offer}
		<div class="bg-brand px-4 py-1.5 text-center text-xs font-medium text-white">{offer}</div>
	{/if}

	<header class="sticky top-0 z-30 border-b border-line bg-surface/95 backdrop-blur">
		{#if theme.header === 'centered'}
			<div
				class="mx-auto grid h-16 max-w-6xl grid-cols-[1fr_auto_1fr] items-center gap-4 px-4 sm:px-8"
			>
				<nav class="hidden items-center gap-5 text-sm text-ink-soft md:flex" aria-label="Shop">
					<a href="/products" class="hover:text-ink">Shop all</a>
					{#each categories.slice(0, 3) as c (c.id)}
						<a href="/products?category={c.slug}" class="hover:text-ink">{c.name}</a>
					{/each}
				</nav>
				<a
					href="/"
					class="col-start-2 truncate text-center text-xl font-semibold tracking-[-0.03em] text-ink"
				>
					{store.name}
				</a>
				<div class="flex justify-end">{@render actions()}</div>
			</div>
			<div class="border-t border-line px-4 py-2 sm:px-8">
				{@render search('mx-auto max-w-md')}
			</div>
		{:else}
			<div class="mx-auto flex h-16 max-w-7xl items-center gap-4 px-4 sm:px-8">
				<a
					href="/"
					class="min-w-0 shrink truncate text-lg font-semibold tracking-[-0.02em] text-ink"
				>
					{store.name}
				</a>
				{@render search('mx-auto hidden w-full max-w-lg md:block')}
				<div class="ml-auto md:ml-0">{@render actions()}</div>
			</div>
			<div class="px-4 pb-3 md:hidden">{@render search('')}</div>
			{#if categories.length}
				<nav
					class="mx-auto flex max-w-7xl gap-1 overflow-x-auto px-3 pb-2 text-sm sm:px-7"
					aria-label="Categories"
				>
					<a
						href="/products"
						class="shrink-0 rounded-lg px-2.5 py-1.5 text-ink-soft hover:bg-surface-2 hover:text-ink"
					>
						Shop all
					</a>
					{#each categories as c (c.id)}
						<a
							href="/products?category={c.slug}"
							class="shrink-0 rounded-lg px-2.5 py-1.5 text-ink-soft hover:bg-surface-2 hover:text-ink"
						>
							{c.name}
						</a>
					{/each}
				</nav>
			{/if}
		{/if}
	</header>

	<main id="main-content" class="flex-1">
		{@render children()}
	</main>

	<footer class="mt-16 border-t border-line bg-surface">
		<div class="mx-auto grid max-w-7xl gap-8 px-4 py-10 text-sm sm:grid-cols-3 sm:px-8">
			<div>
				<p class="font-semibold text-ink">{store.name}</p>
				{#if settings.legalName && settings.legalName !== store.name}
					<p class="mt-1 text-ink-mute">Sold by {settings.legalName}</p>
				{/if}
				{#if settings.city}<p class="text-ink-mute">{settings.city}</p>{/if}
			</div>
			<div>
				<p class="font-semibold text-ink">Shop</p>
				<ul class="mt-2 space-y-1.5 text-ink-mute">
					<li><a href="/products" class="hover:text-ink">All products</a></li>
					<li><a href="/cart" class="hover:text-ink">Cart</a></li>
					<li>
						<a href={customer ? '/account' : '/account/login'} class="hover:text-ink">
							Your orders
						</a>
					</li>
				</ul>
			</div>
			<div>
				<p class="font-semibold text-ink">Contact</p>
				<ul class="mt-2 space-y-1.5 text-ink-mute">
					{#if settings.supportEmail}
						<li>
							<a href="mailto:{settings.supportEmail}" class="hover:text-ink">
								{settings.supportEmail}
							</a>
						</li>
					{/if}
					{#if settings.phone}
						<li>
							<a href="tel:+91{settings.phone}" class="hover:text-ink">+91 {settings.phone}</a>
						</li>
					{/if}
					<li class="flex items-center gap-1.5">
						<Icon name="lock" size={14} /> Secure payments by Razorpay
					</li>
				</ul>
			</div>
		</div>
		<div class="border-t border-line py-4 text-center text-xs text-ink-mute">
			Powered by Sympho<span class="text-brand-strong">Kart</span>
		</div>
	</footer>
</div>
