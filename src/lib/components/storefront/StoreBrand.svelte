<script lang="ts">
	import { monogram } from '$lib/storefront/motion';
	import type { ThemeId } from '$lib/storefront/themes';

	/**
	 * The store's mark in its theme's style: the merchant's own logo when they
	 * have uploaded one (always shown whole), else the theme's lettering. Used
	 * by the storefront header, menu and footer, and by the logo preview in the
	 * merchant admin.
	 */
	let {
		theme,
		name,
		logoUrl = null,
		withName = true,
		size = 'md',
		light = false
	}: {
		theme: ThemeId;
		name: string;
		logoUrl?: string | null;
		/** Keep the store's name beside the logo. */
		withName?: boolean;
		size?: 'md' | 'lg';
		/** On a dark footer: white name, and the logo on a white plate so dark logos stay visible. */
		light?: boolean;
	} = $props();

	// A logo that cannot be loaded must not leave the header without a name.
	let broken = $state<string | null>(null);
	const logo = $derived(logoUrl && broken !== logoUrl ? logoUrl : null);
	const showName = $derived(!logo || withName);

	const MARK: Record<Exclude<ThemeId, 'studio'>, string> = {
		lotus: 'rounded-full bg-brand text-white',
		bazaar: 'rounded-[0.75rem] border-2 border-ink bg-brand text-white group-hover:rotate-[-6deg]',
		volt: 'mark-cut bg-[var(--mark)] text-[var(--mark-ink)] font-[family-name:var(--sf-display)] !font-bold',
		mahal:
			'mark-arch bg-brand-deep pt-1 font-[family-name:var(--sf-display)] !font-normal text-[var(--sf-gilt)]'
	};
	const LETTERING: Record<ThemeId, string> = {
		lotus: 'font-[420] tracking-[-0.02em]',
		studio: 'wordmark',
		bazaar: 'font-extrabold tracking-[-0.01em]',
		volt: 'font-bold tracking-[-0.02em]',
		mahal: 'tracking-[0.05em] uppercase'
	};
	const textSize = $derived(
		theme === 'studio'
			? size === 'lg'
				? 'text-base sm:text-[1.35rem]'
				: 'text-lg'
			: theme === 'mahal'
				? size === 'lg'
					? 'text-lg sm:text-[1.45rem]'
					: 'text-lg'
				: size === 'lg'
					? 'text-[1.4rem]'
					: 'text-xl'
	);

	const logoHeight = $derived(light ? 'h-12' : size === 'lg' ? 'h-11' : 'h-10');
	/**
	 * The least room the name needs beside a logo. With less, it wraps onto a
	 * second line that is out of sight, instead of shrinking to "Na…".
	 */
	const nameBasis = $derived(logo ? `flex: 1 1 min(6rem, ${name.length * 0.4}em)` : undefined);

	/** Catches a logo that failed before the page was hydrated. */
	function checkLoaded(node: HTMLImageElement) {
		if (node.complete && node.naturalWidth === 0) broken = logoUrl;
	}
</script>

<span
	class="group flex min-w-0 items-center gap-2.5 {logo
		? `flex-wrap content-start overflow-hidden ${logoHeight}`
		: ''}"
>
	{#if logo}
		<img
			src={logo}
			alt={showName ? '' : name}
			use:checkLoaded
			onerror={() => (broken = logo)}
			class="w-auto min-w-0 shrink-0 object-contain {theme === 'lotus' || theme === 'bazaar'
				? 'rounded-lg'
				: ''} {light ? 'bg-white p-1.5' : ''} {withName
				? 'max-w-28'
				: 'max-w-40 sm:max-w-52'} {logoHeight}"
		/>
	{:else if theme !== 'studio'}
		<span
			class="grid shrink-0 place-items-center font-semibold transition-transform duration-300 group-hover:scale-105 {MARK[
				theme
			]} {theme === 'mahal' && size === 'lg' ? 'max-sm:hidden' : ''} {size === 'lg'
				? 'size-10 text-base'
				: 'size-9 text-sm'}"
			style:--mark={light ? 'var(--sf-spark)' : 'var(--color-brand)'}
			style:--mark-ink={light ? 'var(--color-ink)' : '#fff'}
			aria-hidden="true"
		>
			{monogram(name)}
		</span>
	{/if}
	{#if showName}
		<span
			style={nameBasis}
			class="min-w-0 truncate font-[family-name:var(--sf-display)] {light
				? 'text-white'
				: 'text-ink'} {LETTERING[theme]} {textSize}"
		>
			{name}
		</span>
	{/if}
</span>

<style>
	/* Volt: two cut corners. Mahal: a small arch. */
	.mark-cut {
		clip-path: polygon(22% 0, 100% 0, 100% 78%, 78% 100%, 0 100%, 0 22%);
	}
	.mark-arch {
		border-radius: 999px 999px 0 0;
		box-shadow: inset 0 0 0 1.5px var(--sf-gold);
	}
	.wordmark {
		font-weight: 780;
		font-stretch: 120%;
		letter-spacing: -0.05em;
		text-transform: uppercase;
	}
</style>
