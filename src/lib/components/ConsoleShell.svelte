<script lang="ts">
	import type { Snippet } from 'svelte';
	import { page } from '$app/state';
	import { afterNavigate } from '$app/navigation';
	import { findCurrent, isActive, isPlanned, type NavGroup } from '$lib/navigation';
	import Icon from './Icon.svelte';
	import Logo from './Logo.svelte';
	import ThemeToggle from './ThemeToggle.svelte';

	/**
	 * Console shell for Sympho Admin and the merchant admin (design.md §5.1):
	 * 256px sidebar (off-canvas below lg), 60px sticky blurred header, 1440px main.
	 */
	let {
		nav,
		logoSubtitle,
		user,
		logoutAction,
		accountHref,
		headerExtra,
		groupLabels = true,
		children
	}: {
		nav: NavGroup[];
		logoSubtitle: string;
		user: { name: string; email: string };
		logoutAction: string;
		/** Where the user card links to (their own account page), if anywhere. */
		accountHref?: string;
		headerExtra?: Snippet;
		/** Show the group names (Billing, Support…) above the menu items and in the breadcrumb. */
		groupLabels?: boolean;
		children: Snippet;
	} = $props();

	let drawerOpen = $state(false);
	let scrolled = $state(false);

	const current = $derived(findCurrent(nav, page.url.pathname));
	const initials = $derived(
		user.name
			.split(/\s+/)
			.filter(Boolean)
			.slice(0, 2)
			.map((w) => w[0]?.toUpperCase())
			.join('')
	);

	afterNavigate(() => (drawerOpen = false));

	$effect(() => {
		const onScroll = () => (scrolled = window.scrollY > 8);
		onScroll();
		window.addEventListener('scroll', onScroll, { passive: true });
		return () => window.removeEventListener('scroll', onScroll);
	});

	$effect(() => {
		if (!drawerOpen) return;
		const onKey = (e: KeyboardEvent) => e.key === 'Escape' && (drawerOpen = false);
		window.addEventListener('keydown', onKey);
		return () => window.removeEventListener('keydown', onKey);
	});
</script>

<a
	href="#main-content"
	class="sr-only z-50 rounded-lg bg-surface px-3 py-2 text-sm font-semibold text-ink shadow-md focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
>
	Skip to content
</a>

{#if drawerOpen}
	<button
		type="button"
		class="fixed inset-0 z-30 bg-(--scrim) backdrop-blur-sm lg:hidden"
		aria-label="Close menu"
		onclick={() => (drawerOpen = false)}
	></button>
{/if}

<aside
	class="vt-sidebar fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-line bg-surface transition-transform duration-(--duration-base) ease-(--ease-spring) lg:translate-x-0 {drawerOpen
		? 'translate-x-0 shadow-xl'
		: '-translate-x-full'}"
	aria-label="Main navigation"
>
	<div class="flex h-16 shrink-0 items-center px-5">
		<a href={nav[0]?.items[0]?.href ?? '/'} class="rounded-lg">
			<Logo height={30} subtitle={logoSubtitle} />
		</a>
	</div>

	<nav class="flex-1 overflow-y-auto px-3 pb-4">
		{#each nav as group (group.label)}
			{#if groupLabels}
				<p class="mt-4 mb-1.5 px-2.5 text-[11.5px] font-medium text-ink-faint">{group.label}</p>
			{/if}
			<ul class="flex flex-col gap-0.5 {groupLabels ? '' : 'mt-0.5 first:mt-4'}">
				{#each group.items as item (item.href)}
					{@const active = isActive(item, page.url.pathname) && current?.item === item}
					{@const planned = isPlanned(item)}
					<li>
						<a
							href={item.href}
							title={planned ? `${item.hint} (planned for Phase ${item.phase})` : item.hint}
							aria-current={active ? 'page' : undefined}
							class="interactive flex h-[34px] items-center gap-2.5 rounded-lg px-2.5 text-nav {active
								? 'bg-surface-3 font-semibold text-ink'
								: planned
									? 'font-medium text-ink-mute hover:bg-surface-2 hover:text-ink-soft'
									: 'font-medium text-ink-soft hover:bg-surface-2 hover:text-ink'}"
						>
							<Icon
								name={item.icon}
								size={18}
								filled={active}
								class={active ? 'text-brand-strong' : 'text-ink-mute'}
							/>
							<span class="min-w-0 flex-1 truncate">{item.name}</span>
							{#if item.count}
								<span
									class="rounded-full bg-brand-soft px-1.5 text-2xs font-semibold text-brand-ink tabular-nums"
								>
									{item.count > 99 ? '99+' : item.count}<span class="sr-only"> waiting</span>
								</span>
							{/if}
							{#if planned}
								<span
									class="rounded-md bg-surface-2 px-1.5 py-px font-mono text-2xs text-ink-mute"
									aria-label="Planned for Phase {item.phase}"
								>
									P{item.phase}
								</span>
							{/if}
						</a>
					</li>
				{/each}
			</ul>
		{/each}
	</nav>

	<div class="flex items-center gap-3 border-t border-line p-4">
		<span
			class="grid size-9 shrink-0 place-items-center rounded-full bg-brand-soft text-xs font-semibold text-brand-ink"
			aria-hidden="true"
		>
			{initials}
		</span>
		<svelte:element
			this={accountHref ? 'a' : 'div'}
			href={accountHref}
			title={accountHref ? 'Your account' : undefined}
			class="min-w-0 flex-1 {accountHref ? 'rounded-lg hover:text-brand-strong' : ''}"
		>
			<p class="truncate text-ui font-semibold text-ink">{user.name}</p>
			<p class="truncate text-meta text-ink-mute">{user.email}</p>
		</svelte:element>
		<form method="POST" action={logoutAction}>
			<button
				type="submit"
				class="grid size-8 place-items-center rounded-lg text-ink-mute hover:bg-surface-2 hover:text-ink"
				aria-label="Sign out"
				title="Sign out"
			>
				<Icon name="logout" size={18} />
			</button>
		</form>
	</div>
</aside>

<div class="lg:pl-64">
	<header
		class="vt-header sticky top-0 z-20 flex h-15 items-center gap-3 border-b px-4 backdrop-blur-[8px] sm:px-8 lg:px-10 {scrolled
			? 'border-line'
			: 'border-transparent'}"
		style="background: color-mix(in oklab, var(--color-canvas) 88%, transparent)"
	>
		<button
			type="button"
			class="grid size-8 place-items-center rounded-lg text-ink-mute hover:bg-surface-2 hover:text-ink lg:hidden"
			aria-label="Open menu"
			title="Open menu"
			onclick={() => (drawerOpen = true)}
		>
			<Icon name="menu" size={20} />
		</button>

		<nav aria-label="Breadcrumb" class="min-w-0 flex-1">
			{#if current}
				<ol class="flex items-center gap-1.5 text-ui">
					{#if groupLabels}
						<li class="hidden text-ink-mute sm:block">{current.group.label}</li>
						<li class="hidden text-ink-faint sm:block" aria-hidden="true">/</li>
					{/if}
					<li class="truncate font-semibold text-ink" aria-current="page">{current.item.name}</li>
				</ol>
			{/if}
		</nav>

		<div class="flex items-center gap-2">
			{@render headerExtra?.()}
			<ThemeToggle />
		</div>
	</header>

	<main id="main-content" class="vt-page mx-auto w-full max-w-360 px-4 pt-6 pb-16 sm:px-8 lg:px-10">
		{@render children()}
	</main>
</div>
