<script lang="ts">
	import type { Snippet } from 'svelte';
	import Icon from '$lib/components/Icon.svelte';
	import Logo from '$lib/components/Logo.svelte';
	import { CHAPTERS, SUPPORT_EMAIL, type SiteCta } from '$lib/site';

	/**
	 * The frame of every symphokart.com page: the logo, one menu button, and a
	 * footer. On the landing page (`story`) it also shows where you are: a rail
	 * of chapters on the right and a counter with the main button at the bottom.
	 */
	let {
		cta = null,
		story = false,
		children
	}: { cta?: SiteCta | null; story?: boolean; children: Snippet } = $props();

	let menu: HTMLDialogElement | undefined = $state();
	let menuOpen = $state(false);
	/** The chapter on screen, or -1 before the first. */
	let chapter = $state(-1);
	let ended = $state(false);
	let frame = 0;

	function track() {
		frame ||= requestAnimationFrame(() => {
			frame = 0;
			const top = (id: string) =>
				document.getElementById(id)?.getBoundingClientRect().top ?? Infinity;
			chapter = CHAPTERS.findLastIndex((c) => top(c.id) <= window.innerHeight * 0.5);
			ended = top('end') <= window.innerHeight * 0.8;
		});
	}
	$effect(() => {
		if (story) track();
		return () => cancelAnimationFrame(frame);
	});

	/** Pricing has its own buttons, and so does the end of the page. */
	const showPill = $derived(chapter >= 0 && !ended && CHAPTERS[chapter]?.id !== 'pricing');

	function openMenu() {
		menu?.showModal();
		menuOpen = true;
	}
	const closeMenu = () => menu?.close();
</script>

<svelte:window onscroll={story ? track : undefined} onresize={story ? track : undefined} />

<div class="relative flex min-h-dvh flex-col bg-canvas">
	<a
		href="#main-content"
		class="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-surface focus:px-3 focus:py-2 focus:shadow-md"
	>
		Skip to content
	</a>

	<header
		class="z-20 flex h-18 items-center px-5 sm:px-8 {story
			? 'absolute top-0 left-0 w-full sm:justify-center'
			: 'relative'}"
	>
		<a href="/" aria-label="SymphoKart home"><Logo height={40} /></a>
	</header>

	<button
		type="button"
		class="interactive fixed top-4 right-4 z-40 inline-flex h-10 items-center gap-2 rounded-full border border-line bg-surface/90 pr-2 pl-4 text-ui font-semibold text-ink shadow-md backdrop-blur hover:bg-surface sm:right-6"
		aria-haspopup="dialog"
		aria-expanded={menuOpen}
		onclick={openMenu}
	>
		Menu
		<span class="grid size-7 place-items-center rounded-full bg-ink text-canvas">
			<Icon name="menu" size={16} />
		</span>
	</button>

	{#if story}
		<nav
			class="rail fixed top-1/2 right-6 z-30 hidden -translate-y-1/2 lg:block"
			class:is-in={chapter >= 0}
			inert={chapter < 0}
			aria-label="Chapters"
		>
			<ol
				class="rounded-full border border-line bg-surface/90 px-1.5 py-2.5 shadow-md backdrop-blur"
			>
				{#each CHAPTERS as c, i (c.id)}
					<li>
						<a
							href="#{c.id}"
							class="group relative grid w-5 place-items-center py-1.5"
							aria-label={c.label}
							aria-current={i === chapter ? 'true' : undefined}
						>
							<span
								class="w-1 rounded-full transition-all duration-300 {i === chapter
									? 'h-6 bg-brand'
									: i < chapter
										? 'h-1 bg-brand/50'
										: 'h-1 bg-ink-faint'}"
							></span>
							<span
								class="pointer-events-none absolute right-full mr-3 translate-x-1 rounded-lg bg-ink px-2.5 py-1 text-xs font-medium whitespace-nowrap text-canvas opacity-0 transition group-hover:translate-x-0 group-hover:opacity-100 group-focus-visible:translate-x-0 group-focus-visible:opacity-100"
								aria-hidden="true"
							>
								{c.label}
							</span>
						</a>
					</li>
				{/each}
			</ol>
		</nav>

		{#if cta}
			<div
				class="pill fixed bottom-5 left-1/2 z-30 -translate-x-1/2"
				class:is-in={showPill}
				inert={!showPill}
			>
				<a
					href={cta.href}
					class="interactive inline-flex items-center gap-3 rounded-full border border-line bg-surface/90 p-1 pl-4 text-ui font-semibold whitespace-nowrap text-ink shadow-lg backdrop-blur hover:bg-surface"
				>
					<span
						class="font-mono text-meta font-medium text-ink-mute tabular-nums"
						aria-hidden="true"
					>
						{String(Math.max(1, chapter + 1)).padStart(2, '0')}/{String(CHAPTERS.length).padStart(
							2,
							'0'
						)}
					</span>
					{cta.label}
					<span class="grid size-8 place-items-center rounded-full bg-brand text-white">
						<Icon name="arrow_outward" size={17} />
					</span>
				</a>
			</div>
		{/if}
	{/if}

	<main id="main-content" class="flex-1">{@render children()}</main>

	<footer class="relative border-t border-line bg-canvas">
		<div
			class="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-8 gap-y-5 px-5 py-8 text-xs text-ink-mute sm:px-8"
		>
			<Logo height={28} />
			<nav class="flex flex-wrap gap-x-5 gap-y-2" aria-label="Footer">
				{#each CHAPTERS as c (c.id)}<a href="/#{c.id}" class="hover:text-ink">{c.label}</a>{/each}
				<a href="mailto:{SUPPORT_EMAIL}" class="hover:text-ink">{SUPPORT_EMAIL}</a>
			</nav>
			<p>© {new Date().getFullYear()} SymphoZen Labs · Made in India</p>
		</div>
	</footer>
</div>

<!-- A real dialog: focus moves in, Esc closes, and the page behind is inert. -->
<dialog bind:this={menu} class="menu" aria-label="Menu" onclose={() => (menuOpen = false)}>
	<div class="flex min-h-full flex-col px-5 pt-4 pb-8 sm:px-8">
		<div class="flex h-10 items-center justify-between">
			<Logo height={36} light />
			<button
				type="button"
				class="interactive inline-flex h-10 items-center gap-2 rounded-full bg-white/10 pr-2 pl-4 text-ui font-semibold text-on-dark hover:bg-white/18"
				onclick={closeMenu}
			>
				Close
				<span class="grid size-7 place-items-center rounded-full bg-on-dark text-slate-deep">
					<Icon name="close" size={16} />
				</span>
			</button>
		</div>
		<ol class="my-auto py-10">
			{#each CHAPTERS as c, i (c.id)}
				<li class="menu-row border-b border-white/10" style="--i: {i}">
					<a
						href="/#{c.id}"
						class="group flex items-baseline gap-5 py-[min(1.6svh,0.9rem)] text-[min(2.75rem,6svh,9vw)] leading-tight font-semibold tracking-[-0.035em] text-on-dark transition-[padding,color] duration-300 hover:pl-3 hover:text-on-dark-brand"
						onclick={closeMenu}
					>
						<span class="font-mono text-xs font-medium tracking-normal text-on-dark-mute">
							{String(i + 1).padStart(2, '0')}
						</span>
						{c.label}
					</a>
				</li>
			{/each}
		</ol>
		<div class="flex flex-wrap items-center justify-between gap-4 text-sm text-on-dark-mute">
			<a class="hover:text-on-dark" href="mailto:{SUPPORT_EMAIL}">{SUPPORT_EMAIL}</a>
			{#if cta}
				<a
					href={cta.href}
					class="interactive inline-flex h-11 items-center gap-2 rounded-xl bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-mid"
				>
					{cta.label}
					<Icon name="arrow_forward" size={18} />
				</a>
			{/if}
		</div>
	</div>
</dialog>

<style>
	.rail,
	.pill {
		opacity: 0;
		pointer-events: none;
		transition:
			opacity 0.35s var(--ease-out-soft),
			transform 0.5s var(--ease-spring);
	}
	.rail {
		transform: translateX(1rem);
	}
	.pill {
		transform: translateY(1.5rem);
	}
	.rail.is-in,
	.pill.is-in {
		opacity: 1;
		pointer-events: auto;
		transform: none;
	}

	.menu {
		position: fixed;
		inset: 0;
		width: 100%;
		height: 100dvh;
		max-width: none;
		max-height: none;
		margin: 0;
		padding: 0;
		border: 0;
		overflow-y: auto;
		background: var(--color-slate-deep);
		color: var(--color-on-dark);
	}
	.menu[open] {
		animation: menu-in 0.55s var(--ease-spring) both;
	}
	.menu[open] .menu-row {
		animation: menu-row 0.5s var(--ease-out-soft) calc(0.12s + var(--i) * 0.04s) both;
	}
	:global(html:has(dialog.menu[open])) {
		overflow: hidden;
	}
	@keyframes menu-in {
		from {
			clip-path: inset(0 0 100% 0);
		}
		to {
			clip-path: inset(0);
		}
	}
	@keyframes menu-row {
		from {
			opacity: 0;
			transform: translateY(18px);
		}
	}
</style>
