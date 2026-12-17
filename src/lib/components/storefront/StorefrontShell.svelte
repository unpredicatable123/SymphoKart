<script lang="ts">
	import type { Snippet } from 'svelte';
	import { navigating } from '$app/state';
	import { afterNavigate } from '$app/navigation';
	import Icon from '$lib/components/Icon.svelte';
	import { formatRupees } from '$lib/format';
	import { themeStyle, type Theme } from '$lib/storefront/themes';
	import StoreBrand from './StoreBrand.svelte';
	import StoreDrawer from './StoreDrawer.svelte';
	import StoreHeader from './StoreHeader.svelte';
	import MahalRule from './themes/MahalRule.svelte';

	/**
	 * The storefront frame for every theme (always light): offer bar, header
	 * (StoreHeader), the menu on phones and tablets (StoreDrawer), a loading bar
	 * between pages, and the footer with the seller's details. Each theme has
	 * its own footer: Lotus a big serif name on paper, Studio a black one,
	 * Bazaar terracotta with a wavy edge, Volt near-black with a cut corner,
	 * Mahal wine with a palace parapet.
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
		categories: { id: string; name: string; slug: string; count: number; image: string | null }[];
		/** The merchant's own bar text (Home page settings); shown on every theme. */
		announcement?: string | null;
		cartCount: number;
		customer: { name: string } | null;
		preview: boolean;
		/** Refer-a-friend amounts, when the store has it switched on. */
		referral?: { friendPaise: number; rewardPaise: number } | null;
		children: Snippet;
	} = $props();

	const same = (text: string) => text.trim().toLowerCase();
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
		]
			.filter((m): m is string => !!m)
			// The merchant may have written one of these lines themselves: say it once.
			.filter((m, i, all) => all.findIndex((o) => same(o) === same(m)) === i)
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

	let menuOpen = $state(false);
	afterNavigate(() => {
		menuOpen = false;
	});
	$effect(() => {
		document.documentElement.style.overflow = menuOpen ? 'hidden' : '';
		return () => {
			document.documentElement.style.overflow = '';
		};
	});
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
	const loading = $derived(!!navigating.to);
</script>

<svelte:head>
	<link rel="stylesheet" href={theme.font.href} />
</svelte:head>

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

	<StoreHeader
		{store}
		{theme}
		{settings}
		{categories}
		{cartCount}
		{customer}
		onmenu={() => (menuOpen = true)}
	/>
	{#if menuOpen}
		<StoreDrawer
			{store}
			{theme}
			{settings}
			{categories}
			{cartCount}
			{customer}
			onclose={() => (menuOpen = false)}
		/>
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

	@keyframes sf-fade-swap {
		from {
			opacity: 0;
			transform: translateY(6px);
		}
	}
</style>
