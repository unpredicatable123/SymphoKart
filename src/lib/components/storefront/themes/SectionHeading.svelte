<script lang="ts">
	import Icon from '$lib/components/Icon.svelte';
	import MahalRule from './MahalRule.svelte';
	import { reveal } from '$lib/storefront/motion';
	import { pad2 } from '$lib/storefront/autoplay.svelte';
	import type { Theme } from '$lib/storefront/themes';

	/**
	 * A section title in the theme's voice. Lotus: centred serif with a small
	 * italic line above. Studio: a numbered index line over wide capitals.
	 * Bazaar: rounded heavy type with a marigold highlighter on the last word.
	 * Volt: a heavy title after a blue slash, with a rule out to a cut button.
	 * Mahal: centred capitals over a gold line with a lotus bud.
	 */
	let {
		theme,
		title,
		eyebrow,
		href = null,
		index = 0,
		id
	}: {
		theme: Theme;
		title: string;
		eyebrow: string;
		href?: string | null;
		/** The section's place on the page, for Studio's numbering. */
		index?: number;
		id?: string;
	} = $props();

	const lastSpace = $derived(title.trimEnd().lastIndexOf(' '));
	const head = $derived(lastSpace > 0 ? title.slice(0, lastSpace + 1) : '');
	const tail = $derived(lastSpace > 0 ? title.slice(lastSpace + 1) : title);
</script>

{#if theme.id === 'lotus'}
	<div class="mb-10 scroll-mt-28 text-center" {id} use:reveal>
		<p class="font-[family-name:var(--sf-display)] text-lg text-brand-strong italic">{eyebrow}</p>
		<h2
			class="mt-1 font-[family-name:var(--sf-display)] text-[clamp(2rem,4.4vw,3.4rem)] leading-[1.02] font-[350] tracking-[-0.03em] text-ink"
		>
			{title}
		</h2>
		{#if href}
			<a
				{href}
				class="group mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-ink-soft underline decoration-line-2 underline-offset-[6px] transition-colors hover:text-ink hover:decoration-ink"
			>
				View all
				<Icon
					name="east"
					size={16}
					class="transition-transform duration-300 group-hover:translate-x-1"
				/>
			</a>
		{/if}
	</div>
{:else if theme.id === 'studio'}
	<div class="mb-8 scroll-mt-28" {id} use:reveal>
		<div
			class="flex items-center gap-4 text-[10.5px] font-semibold tracking-[0.22em] text-ink-mute uppercase"
		>
			<span class="tabular-nums">{pad2(index + 1)}</span>
			<span>/</span>
			<span>{eyebrow}</span>
			<span class="h-px flex-1 bg-line-2"></span>
		</div>
		<div class="mt-4 flex items-end justify-between gap-6">
			<h2 class="studio-h2 text-ink">{title}</h2>
			{#if href}
				<a
					{href}
					class="group inline-flex shrink-0 items-center gap-1.5 border-b border-ink pb-1 text-[11px] font-semibold tracking-[0.18em] text-ink uppercase"
				>
					View all
					<Icon
						name="north_east"
						size={15}
						class="transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
					/>
				</a>
			{/if}
		</div>
	</div>
{:else if theme.id === 'volt'}
	<div class="mb-6 flex scroll-mt-28 items-center gap-4 sm:gap-6" {id} use:reveal>
		<h2
			class="flex min-w-0 items-center gap-3 font-[family-name:var(--sf-display)] text-[clamp(1.7rem,3.6vw,2.9rem)] leading-none font-bold tracking-[-0.03em] text-ink sm:gap-4"
		>
			<span class="volt-slash" aria-hidden="true"></span>
			{title}
		</h2>
		<span class="h-0.5 min-w-4 flex-1 bg-line-2" aria-hidden="true"></span>
		{#if href}
			<a
				{href}
				class="volt-all group inline-flex h-11 shrink-0 items-center gap-2 bg-ink px-5 font-[family-name:var(--sf-display)] text-[15px] font-semibold text-white transition-colors duration-200 hover:bg-brand"
			>
				View all
				<Icon
					name="arrow_forward"
					size={17}
					class="transition-transform duration-300 group-hover:translate-x-0.5"
				/>
			</a>
		{/if}
	</div>
{:else if theme.id === 'mahal'}
	<div class="mb-10 scroll-mt-28 text-center" {id} use:reveal>
		<h2
			class="font-[family-name:var(--sf-display)] text-[clamp(1.7rem,3.8vw,3rem)] leading-[1.1] tracking-[0.02em] text-brand uppercase"
		>
			{title}
		</h2>
		<MahalRule class="mt-4" />
		<p class="mt-3 text-sm text-ink-soft">
			{eyebrow}{#if href}<span class="mx-2.5 text-[var(--sf-gold)]" aria-hidden="true">|</span><a
					{href}
					class="font-medium text-brand underline decoration-[var(--sf-gold)] underline-offset-[6px] transition-colors hover:text-ink"
				>
					View all
				</a>{/if}
		</p>
	</div>
{:else}
	<div class="mb-7 flex scroll-mt-28 items-end justify-between gap-4" {id} use:reveal>
		<div>
			<p class="text-xs font-bold tracking-[0.16em] text-brand uppercase">{eyebrow}</p>
			<h2
				class="mt-1 font-[family-name:var(--sf-display)] text-[clamp(1.75rem,3.4vw,2.6rem)] leading-[1] font-extrabold tracking-[-0.02em] text-ink"
			>
				{head}<span class="bz-swash">{tail}</span>
			</h2>
		</div>
		{#if href}
			<a
				{href}
				class="group inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full border-2 border-ink bg-surface px-4 text-sm font-bold text-ink shadow-[3px_3px_0_0_var(--color-ink)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[5px_5px_0_0_var(--color-ink)]"
			>
				View all
				<Icon
					name="arrow_forward"
					size={16}
					class="transition-transform duration-300 group-hover:translate-x-0.5"
				/>
			</a>
		{/if}
	</div>
{/if}

<style>
	.volt-slash {
		width: 0.42em;
		height: 0.82em;
		flex: none;
		background: var(--color-brand);
		clip-path: polygon(45% 0, 100% 0, 55% 100%, 0 100%);
	}
	.volt-all {
		clip-path: polygon(
			0 0,
			calc(100% - 0.7rem) 0,
			100% 0.7rem,
			100% 100%,
			0.7rem 100%,
			0 calc(100% - 0.7rem)
		);
	}
	.volt-all:focus-visible {
		outline: 3px solid var(--sf-spark);
		outline-offset: -5px;
	}
	.studio-h2 {
		font-family: var(--sf-display);
		font-weight: 740;
		font-stretch: 116%;
		font-size: clamp(1.9rem, 4.6vw, 3.8rem);
		line-height: 0.9;
		letter-spacing: -0.04em;
		text-transform: uppercase;
	}
	.bz-swash {
		background: linear-gradient(
				transparent 52%,
				var(--sf-marigold) 52%,
				var(--sf-marigold) 88%,
				transparent 88%
			)
			no-repeat 0 0 / 100% 100%;
		padding: 0 0.08em;
		margin: 0 -0.04em;
	}
</style>
