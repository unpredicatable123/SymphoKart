<script lang="ts">
	import { fade, fly } from 'svelte/transition';
	import { cubicOut } from 'svelte/easing';
	import Icon from '$lib/components/Icon.svelte';
	import type { Theme } from '$lib/storefront/themes';
	import Photo from './Photo.svelte';
	import StoreBrand from './StoreBrand.svelte';

	/**
	 * The storefront menu on phones and tablets: search, every category with
	 * its photo, the account, the cart and the store's contact details, in the
	 * theme's typeface and corners. Keeps the keyboard inside while open.
	 */
	let {
		store,
		theme,
		settings,
		categories,
		cartCount,
		customer,
		onclose
	}: {
		store: { name: string };
		theme: Theme;
		settings: {
			logoUrl: string | null;
			logoWithName: boolean;
			phone: string | null;
			supportEmail: string | null;
		};
		categories: { id: string; name: string; slug: string; count: number; image: string | null }[];
		cartCount: number;
		customer: { name: string } | null;
		onclose: () => void;
	} = $props();

	const quick = [
		{ href: '/products', icon: 'apps', name: 'Shop all' },
		{ href: '/products?sort=newest', icon: 'auto_awesome', name: 'New in' },
		{ href: '/products?sale=1', icon: 'sell', name: 'On sale' }
	];
	const frame = $derived(
		theme.id === 'bazaar'
			? 'rounded-full'
			: theme.id === 'mahal'
				? 'rounded-t-full'
				: 'rounded-[var(--sf-radius-sm)]'
	);
	const lettering = $derived(
		{
			lotus: 'text-[1.12rem]',
			studio: 'text-[0.95rem] font-bold tracking-tight uppercase',
			bazaar: 'text-[1.12rem] font-semibold',
			volt: 'text-[1.12rem] font-semibold',
			mahal: 'text-[1.12rem] tracking-[0.02em]'
		}[theme.id]
	);

	/** Focus moves into the menu, stays there, and goes back where it was. */
	function trap(node: HTMLElement) {
		const before = document.activeElement as HTMLElement | null;
		node.querySelector<HTMLElement>('[data-close]')?.focus();
		const keydown = (e: KeyboardEvent) => {
			if (e.key === 'Escape') return onclose();
			if (e.key !== 'Tab') return;
			const list = [...node.querySelectorAll<HTMLElement>('aside :is(a, button, input)')];
			const [first, last] = [list[0], list[list.length - 1]];
			if (document.activeElement !== (e.shiftKey ? first : last)) return;
			e.preventDefault();
			(e.shiftKey ? last : first)?.focus();
		};
		node.addEventListener('keydown', keydown);
		return {
			destroy() {
				node.removeEventListener('keydown', keydown);
				before?.focus({ preventScroll: true });
			}
		};
	}
</script>

<div
	class="fixed inset-0 z-50 lg:hidden"
	role="dialog"
	aria-modal="true"
	aria-label="Menu"
	tabindex="-1"
	use:trap
>
	<button
		type="button"
		class="absolute inset-0 bg-ink/45"
		aria-label="Close menu"
		tabindex="-1"
		onclick={onclose}
		transition:fade|global={{ duration: 200 }}
	></button>
	<aside
		class="absolute inset-y-0 left-0 flex w-[min(24rem,88vw)] flex-col bg-surface shadow-2xl"
		transition:fly|global={{ x: -384, duration: 320, easing: cubicOut, opacity: 1 }}
	>
		<div class="flex h-[4.25rem] shrink-0 items-center justify-between gap-3 px-4">
			<a href="/" class="min-w-0" aria-label="{store.name} home">
				<StoreBrand
					theme={theme.id}
					name={store.name}
					logoUrl={settings.logoUrl}
					withName={settings.logoWithName}
				/>
			</a>
			<button
				type="button"
				data-close
				class="grid size-11 shrink-0 place-items-center rounded-[var(--sf-button)] text-ink-soft hover:bg-surface-2 hover:text-ink"
				aria-label="Close menu"
				onclick={onclose}
			>
				<Icon name="close" size={23} />
			</button>
		</div>
		<form action="/products" method="GET" role="search" class="shrink-0 px-4 pb-3">
			<label
				class="flex h-12 items-center gap-2.5 rounded-[var(--sf-button)] border border-line-2 bg-surface px-4 focus-within:border-brand"
			>
				<Icon name="search" size={20} class="text-ink-mute" />
				<span class="sr-only">Search products</span>
				<input
					name="q"
					type="search"
					placeholder="Search for products"
					class="h-full min-w-0 flex-1 border-0 bg-transparent p-0 text-base text-ink placeholder:text-ink-mute focus:ring-0"
				/>
			</label>
		</form>
		<nav class="flex-1 overflow-y-auto overscroll-contain px-2 pb-4" aria-label="Shop">
			<div class="grid grid-cols-3 gap-2 px-2 pb-3">
				{#each quick as l (l.href)}
					<a
						href={l.href}
						class="flex flex-col items-center gap-1.5 rounded-[var(--sf-radius-sm)] bg-surface-2 px-2 py-3 text-[13px] font-medium text-ink active:bg-surface-3"
					>
						<Icon name={l.icon} size={22} class="text-brand-strong" />
						{l.name}
					</a>
				{/each}
			</div>
			<ul>
				{#each categories as c (c.id)}
					<li>
						<a
							href="/products?category={c.slug}"
							class="flex items-center gap-3.5 rounded-[var(--sf-radius-sm)] px-2 py-2 hover:bg-surface-2"
						>
							<span
								class="relative grid size-13 shrink-0 place-items-center overflow-hidden bg-surface-2 ring-1 ring-line {frame}"
							>
								{#if c.image}
									<Photo src={c.image} loading="eager" round={theme.id === 'bazaar'} />
								{:else}
									<Icon name="category" size={20} class="text-ink-faint" />
								{/if}
							</span>
							<span
								class="min-w-0 flex-1 truncate font-[family-name:var(--sf-display)] text-ink {lettering}"
							>
								{c.name}
							</span>
							<span class="text-xs text-ink-mute tabular-nums">{c.count}</span>
							<Icon name="chevron_right" size={20} class="text-ink-faint" />
						</a>
					</li>
				{/each}
			</ul>
			{#if settings.supportEmail || settings.phone}
				<div class="mx-2 mt-4 space-y-1.5 border-t border-line pt-4 text-sm text-ink-mute">
					<p class="font-medium text-ink">Need help?</p>
					{#if settings.phone}
						<a href="tel:+91{settings.phone}" class="block py-0.5 hover:text-ink">
							+91 {settings.phone}
						</a>
					{/if}
					{#if settings.supportEmail}
						<a href="mailto:{settings.supportEmail}" class="block truncate py-0.5 hover:text-ink">
							{settings.supportEmail}
						</a>
					{/if}
				</div>
			{/if}
		</nav>
		<div class="grid shrink-0 grid-cols-2 gap-2 border-t border-line p-3">
			<a
				href={customer ? '/account' : '/account/login'}
				class="flex h-12 min-w-0 items-center justify-center gap-2 rounded-[var(--sf-button)] border border-line-2 px-3 text-sm font-semibold text-ink"
			>
				<Icon name="person" size={20} />
				<span class="truncate">{customer ? customer.name.split(' ')[0] : 'Sign in'}</span>
			</a>
			<a
				href="/cart"
				class="flex h-12 items-center justify-center gap-2 rounded-[var(--sf-button)] bg-brand px-3 text-sm font-semibold text-white"
			>
				<Icon name="shopping_bag" size={20} /> Cart
				<span class="tabular-nums">({cartCount > 99 ? '99+' : cartCount})</span>
			</a>
		</div>
	</aside>
</div>
