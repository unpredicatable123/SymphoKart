<script lang="ts">
	import MahalArch from './themes/MahalArch.svelte';
	import { lightThemeStyle, type Theme } from '$lib/storefront/themes';

	/**
	 * A small picture of a theme's home page, in its own colours and type: the
	 * theme picker in the merchant admin and the themes on symphokart.com. The
	 * page that shows it loads the themes' fonts.
	 */
	let { theme }: { theme: Theme } = $props();
</script>

<div
	class="relative h-36 overflow-hidden rounded-xl border border-line bg-canvas text-ink"
	style={lightThemeStyle(theme)}
	aria-hidden="true"
>
	{#if theme.id === 'lotus'}
		<div class="flex h-full flex-col items-center justify-center gap-2 px-3">
			<div
				class="flex items-center gap-1.5 font-[family-name:var(--sf-display)] text-[1.7rem] leading-none font-light tracking-[-0.04em]"
			>
				<span>Lo</span>
				<span
					class="h-[1.9em] w-[1.6em] rounded-[0.7em_0.15em_0.7em_0.15em] bg-[radial-gradient(circle_at_30%_30%,var(--color-brand-soft),var(--color-brand))]"
				></span>
				<span class="text-brand italic">tus</span>
			</div>
			<div class="flex w-full items-center justify-between gap-2 px-1">
				<span class="h-1 w-10 rounded-full bg-line-2"></span>
				<span class="h-3.5 w-12 rounded-full bg-ink"></span>
			</div>
		</div>
	{:else if theme.id === 'studio'}
		<div class="flex h-full flex-col p-2.5">
			<p
				class="font-[family-name:var(--sf-display)] text-[1.6rem] leading-[0.85] font-extrabold tracking-[-0.04em] uppercase [font-stretch:118%]"
			>
				Studio
			</p>
			<div class="mt-auto grid grid-cols-3 items-end gap-1.5">
				<span class="h-3 w-full bg-ink"></span>
				<span
					class="mx-auto aspect-[4/5] w-full bg-[radial-gradient(closest-side,#9a9a96,transparent)]"
				></span>
				<span class="h-8 w-full bg-surface"></span>
			</div>
			<div class="-mx-2.5 mt-1.5 -mb-2.5 h-2 bg-ink"></div>
		</div>
	{:else if theme.id === 'volt'}
		<div class="grid h-full grid-cols-[1fr_auto] grid-rows-[auto_1fr] gap-1.5 p-2">
			<div class="col-span-2 flex h-4 items-center justify-between bg-ink pl-2">
				<span class="h-1 w-8 bg-white/70"></span>
				<span class="h-full w-6 bg-[var(--sf-spark)]"></span>
			</div>
			<div class="relative overflow-hidden bg-surface">
				<span
					class="absolute inset-y-0 left-0 flex w-[68%] items-end bg-brand p-2 font-[family-name:var(--sf-display)] text-[1.7rem] leading-none font-bold tracking-[-0.03em] text-white [clip-path:polygon(0_0,100%_0,74%_100%,0_100%)]"
				>
					Volt
				</span>
				<span class="absolute top-1/2 right-2.5 size-9 -translate-y-1/2 bg-surface-3"></span>
			</div>
			<div class="grid w-12 gap-1.5">
				<span class="bg-ink"></span>
				<span class="bg-surface"></span>
				<span class="bg-surface"></span>
			</div>
		</div>
	{:else if theme.id === 'mahal'}
		<div class="flex h-full items-end gap-2 border-b-[6px] border-brand-deep pl-3">
			<div class="flex-1 self-center">
				<p
					class="font-[family-name:var(--sf-display)] text-[1.35rem] leading-none text-brand uppercase"
				>
					Mahal
				</p>
				<span class="mt-2.5 block h-3.5 w-14 bg-brand"></span>
			</div>
			<MahalArch class="h-[7.4rem] w-[5.6rem]" />
			<MahalArch class="-mr-5 h-20 w-[3.8rem]" />
		</div>
	{:else}
		<div class="relative h-full bg-[#c9b8e3]">
			<p
				class="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 font-[family-name:var(--sf-display)] text-[2.6rem] leading-none font-extrabold text-white uppercase"
			>
				Sale
			</p>
			<span
				class="absolute top-1/2 left-1/2 h-14 w-11 -translate-x-1/2 -translate-y-1/2 -rotate-6 rounded-lg border-[3px] border-white bg-[#f5dd92] shadow-md"
			></span>
			<span class="absolute top-3 left-4 size-6 rounded-full border-2 border-white bg-[#f4b8c6]"
			></span>
			<span class="absolute right-5 bottom-8 size-8 rounded-full border-2 border-white bg-[#bcdc95]"
			></span>
			<span class="absolute bottom-2 left-1/2 h-3 w-14 -translate-x-1/2 rounded-full bg-ink"></span>
		</div>
	{/if}
</div>
