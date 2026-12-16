<script lang="ts">
	import { THEMES } from '$lib/storefront/themes';
	import { themeShot } from '$lib/site-photos';
	import { scrollProgress } from '$lib/scroll-progress';

	/**
	 * The storefront themes, one after another in the same phone-sized frame:
	 * each slides up over the last, with its name on alternating sides and the
	 * same shop on a computer opposite.
	 */
	const last = THEMES.length - 1;
	let at = $state(0);
</script>

<svelte:head>
	{#each THEMES as t (t.id)}<link rel="stylesheet" href={t.font.href} />{/each}
</svelte:head>

<div
	class="reel"
	style="--last: {last}"
	use:scrollProgress={{ onprogress: (p) => (at = Math.min(last, Math.round(p * last))) }}
>
	<div class="stage">
		{#each THEMES as t, i (t.id)}
			<article
				class="theme"
				class:is-on={i === at}
				class:is-flipped={i % 2 === 1}
				style="--i: {i}"
				aria-label="{t.name} theme"
			>
				<div class="name">
					<h3 style="font-family: {t.vars['--sf-display']}">{t.name}</h3>
					<p>{t.description}</p>
				</div>
				<div class="phone">
					<img src={themeShot(t.id, 'phone')} alt="A shop in {t.name}, on a phone" loading="lazy" />
				</div>
				<div class="desk">
					<img
						src={themeShot(t.id, 'desk')}
						alt="The same shop in {t.name}, on a computer"
						loading="lazy"
					/>
				</div>
			</article>
		{/each}
	</div>
</div>

<style>
	.reel {
		height: calc(100vh + var(--last) * 85vh);
	}
	.stage {
		position: sticky;
		top: 0;
		height: 100vh;
		height: 100svh;
		overflow: clip;
	}
	.theme {
		/* 0 until the theme before it has had its turn, then 1. */
		--t: clamp(0, (var(--p, 0) * var(--last) - var(--i) + 0.8) / 0.6, 1);
		position: absolute;
		inset: 0;
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
		align-items: center;
		gap: clamp(1.5rem, 4vw, 4.5rem);
		padding: 4.5rem clamp(1.25rem, 5vw, 5.5rem);
	}
	.phone {
		grid-area: 1 / 2;
		height: min(78svh, 46rem);
		aspect-ratio: 1 / 2;
		overflow: hidden;
		outline: 1px solid var(--color-line-2);
		outline-offset: -1px;
		clip-path: inset(calc((1 - var(--t)) * 100%) 0 0 0);
	}
	.phone img {
		width: 100%;
		height: 100%;
		transform: translateY(calc((1 - var(--t)) * 18%));
	}
	.name,
	.desk {
		opacity: 0;
		translate: 0 1.5rem;
		transition:
			opacity 0.35s var(--ease-out-soft),
			translate 0.6s var(--ease-spring);
	}
	.is-on .name,
	.is-on .desk {
		opacity: 1;
		translate: 0 0;
	}
	.is-on .desk {
		transition-delay: 0.08s;
	}
	.name {
		grid-area: 1 / 1;
		justify-self: end;
		width: 100%;
		max-width: 21rem;
	}
	.desk {
		grid-area: 1 / 3;
		max-width: 27rem;
	}
	.is-flipped .name {
		grid-column: 3;
		justify-self: start;
	}
	.is-flipped .desk {
		grid-column: 1;
		justify-self: end;
	}
	.desk img {
		outline: 1px solid var(--color-line-2);
		outline-offset: -1px;
	}
	h3 {
		font-size: clamp(2.75rem, 5.4vw, 5rem);
		font-weight: 500;
		line-height: 1;
		letter-spacing: -0.03em;
	}
	.name p {
		margin-top: 1rem;
		font-size: 1rem;
		line-height: 1.55;
		color: var(--color-ink-mute);
	}

	@media (max-width: 1023px) {
		.theme {
			grid-template: auto auto / 1fr;
			align-content: center;
			justify-items: center;
			gap: 1.25rem;
			padding: 4.25rem 1.25rem 5rem;
		}
		.phone {
			grid-area: 1 / 1;
			height: min(60svh, 40rem);
		}
		.name,
		.is-flipped .name {
			grid-area: 2 / 1;
			justify-self: center;
			max-width: 26rem;
			text-align: center;
		}
		.name p {
			margin-top: 0.5rem;
			font-size: 0.9375rem;
		}
		h3 {
			font-size: 2.25rem;
		}
		.desk {
			display: none;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.reel {
			height: auto;
		}
		.stage {
			position: static;
			height: auto;
		}
		.theme {
			--t: 1;
			position: relative;
		}
		.name,
		.desk {
			opacity: 1;
			translate: 0 0;
		}
	}
</style>
