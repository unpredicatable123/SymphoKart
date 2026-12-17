<script lang="ts">
	/**
	 * A merchant's photo in a frame of any shape. Merchants upload every shape
	 * there is, so the photo is always shown whole: a photo close to the frame's
	 * shape fills it edge to edge, and any other sits inside it over its own
	 * background carried on to the frame's edges. A product on a white background therefore looks
	 * as if it was photographed for the frame. Fills its nearest positioned
	 * parent, which clips it to the theme's shape. A frame with a shaped top
	 * (Mahal's arch) sets `--photo-top`, the height its head takes, and the
	 * photo stands below it.
	 */
	let {
		src,
		alt = '',
		loading = 'lazy',
		priority = false,
		round = false,
		class: klass = '',
		style = undefined
	}: {
		src: string;
		alt?: string;
		loading?: 'lazy' | 'eager';
		/** The page's main photo: fetched first. */
		priority?: boolean;
		/** The frame is a circle: keep the photo's corners inside it. */
		round?: boolean;
		class?: string;
		style?: string;
	} = $props();

	/** How much of a photo may be trimmed so that it fills the frame. */
	const TRIM = 0.07;
	const TRIM_ROUND = 0.12;

	let fit = $state<'whole' | 'wide' | 'tall' | 'fill'>('whole');
	function measure(node: HTMLImageElement) {
		const read = () => {
			const frame = node.parentElement!;
			if (!node.naturalWidth || !node.naturalHeight || !frame.clientWidth || !frame.clientHeight)
				return;
			// A shaped top takes its share of the height, and would cut a photo that filled it.
			const top = parseFloat(getComputedStyle(frame).getPropertyValue('--photo-top')) || 0;
			const height = frame.clientHeight * (1 - top / 100);
			const change = node.naturalWidth / node.naturalHeight / (frame.clientWidth / height);
			const trim = 1 - Math.min(change, 1 / change);
			const fills = !top && trim <= (round ? TRIM_ROUND : TRIM);
			fit = fills ? 'fill' : change > 1 ? 'wide' : 'tall';
		};
		if (node.complete) read();
		node.addEventListener('load', read);
		const ro = new ResizeObserver(read);
		ro.observe(node.parentElement!);
		return {
			destroy() {
				node.removeEventListener('load', read);
				ro.disconnect();
			}
		};
	}
</script>

<span class="photo {klass}" class:round data-fit={fit} {style}>
	{#if fit === 'wide' || fit === 'tall'}
		<span class="behind" style:--src="url('{src}')"><i></i><i></i><i></i><i></i></span>
	{/if}
	<img
		{src}
		{alt}
		{loading}
		decoding="async"
		fetchpriority={priority ? 'high' : 'auto'}
		class="whole"
		use:measure
	/>
</span>

<style>
	.photo {
		position: absolute;
		inset: 0;
		display: block;
		overflow: hidden;
		container-type: size;
	}
	.whole {
		--pad: 0px;
		position: absolute;
		inset: var(--pad);
		width: calc(100% - 2 * var(--pad));
		height: calc(100% - 2 * var(--pad));
		max-width: none;
		object-fit: contain;
	}
	.round:not([data-fit='fill']) .whole {
		--pad: 8%;
		width: 84%;
		height: 84%;
	}
	[data-fit='fill'] .whole {
		object-fit: cover;
	}
	/* Where the photo meets its background carried on, the two melt together. */
	[data-fit='wide'] .whole {
		top: calc(50% + var(--photo-top, 0%) / 2);
		height: auto;
		max-height: calc(100% - var(--photo-top, 0%));
		translate: 0 -50%;
		mask: linear-gradient(transparent, #000 2%, #000 98%, transparent);
	}
	[data-fit='tall'] .whole {
		top: var(--photo-top, 0%);
		left: 50%;
		height: calc(100% - var(--photo-top, 0%));
		width: auto;
		translate: -50% 0;
		mask: linear-gradient(90deg, transparent, #000 2%, #000 98%, transparent);
	}
	/* The photo's own background carried on: its four corners, blown up until
	   each is a plain colour and melted together. A white background stays pure
	   white and a cut-out stays clear. Corners, because products that touch an
	   edge of their photo would leave streaks. */
	.behind {
		--blur: clamp(3px, 12cqmin, 48px);
		position: absolute;
		inset: calc(-2 * var(--blur));
		display: grid;
		grid-template: 1fr 1fr / 1fr 1fr;
		filter: blur(var(--blur));
	}
	.behind i {
		background: var(--src) 0 0 / 5000% 5000% no-repeat;
	}
	.behind i:nth-child(2n) {
		background-position-x: 100%;
	}
	.behind i:nth-child(n + 3) {
		background-position-y: 100%;
	}
</style>
