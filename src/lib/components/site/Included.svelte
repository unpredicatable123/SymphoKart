<script lang="ts">
	import { smallPhoto, type SitePhoto } from '$lib/site-photos';
	import { scrollProgress } from '$lib/scroll-progress';

	/** What every plan has, as one long passage that lights up as it is read. */
	const parts: (string | { photo: SitePhoto })[] = [
		'Products with variants, photos and stock.',
		{ photo: 'soap' },
		'GST invoices and credit notes. Coupons, automatic offers',
		{ photo: 'bangles' },
		'and rewards for bringing a friend. Reviews from real buyers. Refunds, returns and exchanges.',
		{ photo: 'parcels' },
		'Staff sign-ins with the right access. Your own domain.',
		{ photo: 'thread' },
		'Guest checkout and customer accounts. A home page you design yourself.'
	];
	const words = parts.flatMap((p): (string | { photo: SitePhoto })[] =>
		typeof p === 'string' ? p.split(' ') : [p]
	);
</script>

<p class="lines" style="--n: {words.length}" use:scrollProgress={{ mode: 'pass' }}>
	{#each words as w, i (i)}
		{#if typeof w === 'string'}
			<span style="--i: {i}">{w}</span>{' '}
		{:else}
			<img src={smallPhoto(w.photo)} alt="" loading="lazy" style="--i: {i}" />{' '}
		{/if}
	{/each}
</p>

<style>
	.lines {
		font-size: clamp(1.75rem, 4.4vw, 3.75rem);
		font-weight: 500;
		line-height: 1.16;
		letter-spacing: -0.04em;
		text-wrap: pretty;
	}
	.lines > * {
		/* Lights up between coming well into view and its middle passing. */
		--lit: clamp(0, (var(--p, 1) - 0.22) / 0.34 * var(--n) - var(--i), 1);
		opacity: calc(0.16 + var(--lit) * 0.84);
	}
	.lines img {
		display: inline-block;
		width: 1.75em;
		height: 0.86em;
		margin-inline: 0.04em;
		vertical-align: -0.09em;
		object-fit: cover;
		border-radius: 999px;
	}
</style>
