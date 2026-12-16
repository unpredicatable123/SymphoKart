<script lang="ts">
	import Icon from '$lib/components/Icon.svelte';
	import { scenePhoto, smallPhoto, type SitePhoto } from '$lib/site-photos';
	import { scrollProgress } from '$lib/scroll-progress';
	import { chapterNumber } from '$lib/site';

	/**
	 * What SymphoKart does. Photos circle the question, one of them grows to
	 * fill the window, and the facts are drawn over full-screen scenes that
	 * slide over each other.
	 */
	const ring: SitePhoto[] = [
		'bangles',
		'tea',
		'potter',
		'thread',
		'soap',
		'powder',
		'harvest',
		'textile',
		'sewing',
		'masala',
		'wheel',
		'parcels'
	];

	const steps = [
		'Payment',
		'GST invoice',
		'Packing',
		'Tracking link',
		'Delivery',
		'Return or exchange',
		'Refund',
		'Review'
	].map((label, i, all) => {
		const a = (i / all.length) * Math.PI * 2 - Math.PI / 2;
		const [cos, sin] = [Math.cos(a), Math.sin(a)];
		return {
			label,
			x: +(50 + cos * 33).toFixed(2),
			y: +(50 + sin * 42).toFixed(2),
			side: cos > 0.1 ? 'right' : cos < -0.1 ? 'left' : sin < 0 ? 'top' : 'bottom'
		};
	});
</script>

<!-- The question, then the first fact: one pinned stage, so the photo never jumps. -->
<section id="features" class="pin first" use:scrollProgress aria-labelledby="features-title">
	<div class="stage">
		<div class="question">
			<div class="ring" aria-hidden="true">
				{#each ring as name, i (name)}
					<img src={smallPhoto(name)} alt="" loading="lazy" style="--i: {i}; --size: {i % 3}" />
				{/each}
			</div>
			<div class="ask">
				<p class="number">[{chapterNumber('features')}]</p>
				<h2 id="features-title">What does it take to sell <em>online?</em></h2>
			</div>
			<p class="answer">
				A shop front, payments, GST, packing, returns. <em>We built all of it into one place.</em>
			</p>
		</div>

		<div class="scene grow">
			<img class="back" {...scenePhoto('spices')} alt="" loading="lazy" />
			<div class="figure flow" aria-hidden="true">
				<span class="track"></span>
				<span class="node" style="--at: 0%"><b>Your customer</b></span>
				<span class="node" style="--at: 100%"><b>Your Razorpay account</b></span>
				<span class="chip travel">₹1,249</span>
				<span class="aside"><i></i><b>SymphoKart takes ₹0</b></span>
			</div>
			<div class="words">
				<h3>0% commission</h3>
				<p>
					Customers pay into your own Razorpay account. We never hold the money or take a share.
				</p>
			</div>
		</div>
	</div>
</section>

<section class="pin next" use:scrollProgress aria-labelledby="scene-order">
	<div class="stage scene">
		<img class="back" {...scenePhoto('threads')} alt="" loading="lazy" />
		<div class="figure spokes" aria-hidden="true">
			<svg viewBox="0 0 100 100" preserveAspectRatio="none">
				{#each steps as s, i (s.label)}
					<line x1="50" y1="50" x2={s.x} y2={s.y} pathLength="1" style="--i: {i}" />
				{/each}
			</svg>
			{#each steps as s, i (s.label)}
				<span class="spoke {s.side}" style="--i: {i}; left: {s.x}%; top: {s.y}%">
					<i></i><b>{s.label}</b>
				</span>
			{/each}
			<span class="chip centre">Order #1042</span>
		</div>
		<div class="words">
			<h3 id="scene-order">One order, every step</h3>
			<p>
				From the payment to a return, each step has its place in your admin, and the customer is
				emailed as the parcel moves.
			</p>
		</div>
	</div>
</section>

<section class="pin next final" use:scrollProgress aria-labelledby="scene-gst">
	<div class="stage scene">
		<img class="back" {...scenePhoto('parcels')} alt="" loading="lazy" />
		<div class="figure gst">
			<p class="sum">₹1,000 of goods at 5% GST</p>
			<div class="bar">
				<p>Delivered in your state</p>
				<div class="box">
					<span>CGST <b>₹25</b></span><span>SGST <b>₹25</b></span>
				</div>
			</div>
			<div class="bar">
				<p>Delivered to another state</p>
				<div class="box dashed"><span>IGST <b>₹50</b></span></div>
			</div>
		</div>
		<div class="words">
			<h3 id="scene-gst">GST, worked out for you</h3>
			<p>
				The delivery address decides the tax. The invoice is ready the moment an order is paid, and
				every refund gets its credit note.
			</p>
			<a class="more" href="#included">
				Everything included <Icon name="arrow_downward" size={16} />
			</a>
		</div>
	</div>
</section>

<style>
	/*
	 * Timing: a pinned section's --p runs from 0 to 1 over its height less one
	 * screen. The next scene starts to cover it one screen before the end, so
	 * each drawing is finished well before that.
	 */
	.pin {
		position: relative;
	}
	.first {
		height: 600vh;
	}
	.next {
		--q: clamp(0, (var(--p) - 0.02) / 0.38, 1);
		height: 330vh;
		/* Slides up over the scene before it, which is still pinned. */
		margin-top: -100vh;
	}
	.final {
		--q: clamp(0, (var(--p) - 0.02) / 0.6, 1);
		height: 260vh;
	}
	.stage {
		position: sticky;
		top: 0;
		height: 100vh;
		height: 100svh;
		overflow: clip;
	}

	/* ---- The question ---- */
	.question {
		/* in: the ring forms. out: it flies apart. say, bye: the answer. */
		--in: clamp(0, var(--p) / 0.08, 1);
		--out: clamp(0, (var(--p) - 0.22) / 0.16, 1);
		--say: clamp(0, (var(--p) - 0.27) / 0.06, 1);
		--bye: clamp(0, (var(--p) - 0.42) / 0.04, 1);
		position: absolute;
		inset: 0;
		display: grid;
		place-items: center;
		background: color-mix(
			in oklab,
			var(--color-brand-soft) calc(var(--in) * 100%),
			var(--color-canvas)
		);
	}
	.ring {
		position: absolute;
		inset: 0;
	}
	.ring img {
		--a: calc(var(--i) * 30deg + var(--p) * 260deg);
		--reach: calc(0.78 + var(--in) * 0.22 + var(--out) * 1.5);
		position: absolute;
		left: 50%;
		top: 50%;
		width: calc((6.4 + var(--size) * 1.7) * 1vw);
		max-width: none;
		opacity: calc(0.45 + var(--in) * 0.55);
		mix-blend-mode: multiply;
		translate: -50% -50%;
		transform: translate(
				calc(cos(var(--a)) * 33vw * var(--reach)),
				calc(sin(var(--a)) * 37vh * var(--reach))
			)
			scale(calc(0.7 + var(--in) * 0.3 + var(--out) * 0.6));
	}
	.ask,
	.answer {
		grid-area: 1 / 1;
		max-width: 40rem;
		padding-inline: 1.5rem;
		text-align: center;
	}
	.number {
		font-family: var(--font-mono);
		font-size: 0.8125rem;
		color: var(--color-ink-mute);
	}
	.ask {
		opacity: calc(1 - var(--out) * 3);
		transform: translateY(calc(var(--out) * -3rem));
	}
	h2 {
		max-width: 11em;
		margin: 0.75rem auto 0;
		font-size: clamp(2rem, 4.2vw, 3.5rem);
		font-weight: 550;
		line-height: 1.06;
		letter-spacing: -0.04em;
		text-wrap: balance;
	}
	em {
		font-style: normal;
		color: var(--color-brand-strong);
	}
	.answer {
		font-size: clamp(1.5rem, 3vw, 2.5rem);
		font-weight: 500;
		line-height: 1.2;
		letter-spacing: -0.03em;
		text-wrap: balance;
		opacity: calc(var(--say) - var(--bye));
		transform: translateY(calc((1 - var(--say)) * 2.5rem - var(--bye) * 2.5rem));
	}

	/* ---- Full-screen scenes ---- */
	.scene {
		isolation: isolate;
		color: var(--color-on-dark);
		background: var(--color-slate-deep);
	}
	.grow {
		/* open: the photo fills the window. q: the drawing. */
		--open: clamp(0, (var(--p) - 0.42) / 0.16, 1);
		--q: clamp(0, (var(--p) - 0.57) / 0.17, 1);
		--shut: calc((1 - var(--open)) * (1 - var(--open)) * 50%);
		position: absolute;
		inset: 0;
		clip-path: inset(var(--shut));
		opacity: calc(var(--open) * 200);
	}
	.back {
		position: absolute;
		inset: 0;
		z-index: -2;
		width: 100%;
		height: 100%;
		object-fit: cover;
		transform: scale(calc(1.12 - var(--q) * 0.1));
	}
	.scene::before {
		content: '';
		position: absolute;
		inset: 0;
		z-index: -1;
		/* Dark enough for the words at the bottom and the drawing in the middle. */
		background:
			linear-gradient(to top, rgb(10 14 12 / 0.86), rgb(10 14 12 / 0.1) 62%), rgb(10 14 12 / 0.5);
	}
	.grow::before {
		opacity: calc(var(--q) * 3);
	}
	.words {
		position: absolute;
		left: clamp(1.25rem, 3vw, 3rem);
		bottom: clamp(2.5rem, 6vh, 3.5rem);
		max-width: 27rem;
		padding-right: 1.25rem;
	}
	.grow .words {
		opacity: calc(var(--q) * 4);
	}
	.words h3 {
		font-size: clamp(1.9rem, 3.6vw, 3.1rem);
		font-weight: 500;
		line-height: 1.05;
		letter-spacing: -0.04em;
		color: var(--color-on-dark-brand);
		text-wrap: balance;
	}
	.words p {
		text-wrap: pretty;
		margin-top: 0.75rem;
		font-size: 1.0625rem;
		line-height: 1.5;
	}
	.more {
		display: inline-flex;
		align-items: center;
		gap: 0.35rem;
		margin-top: 0.9rem;
		font-size: 0.9375rem;
		font-weight: 600;
		text-decoration: underline;
		text-underline-offset: 4px;
		text-decoration-color: rgb(255 255 255 / 0.35);
	}
	.more:hover {
		text-decoration-color: currentColor;
	}

	/* ---- Drawings ---- */
	.figure {
		position: absolute;
		left: 50%;
		top: 41%;
		translate: -50% -50%;
		font-size: 0.9375rem;
	}
	.figure b {
		font-weight: 550;
		white-space: nowrap;
	}
	.chip {
		display: grid;
		place-items: center;
		height: 2.5rem;
		padding-inline: 1.1rem;
		border-radius: 999px;
		background: var(--color-on-dark-brand);
		color: var(--color-slate-deep);
		font-size: 1rem;
		font-weight: 600;
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
	}

	/* Money travels from the customer to the merchant, past SymphoKart. */
	.flow {
		width: min(44rem, 70vw);
		height: 13rem;
		opacity: calc(var(--q) * 5);
	}
	.track {
		position: absolute;
		inset: 4.5rem 0 auto;
		height: 1.5px;
		background: linear-gradient(
			to right,
			var(--color-on-dark) calc(var(--q) * 100%),
			rgb(255 255 255 / 0.28) calc(var(--q) * 100%)
		);
	}
	.node {
		position: absolute;
		left: var(--at);
		top: 4.5rem;
	}
	.node::before {
		content: '';
		position: absolute;
		left: -0.55rem;
		top: -0.5rem;
		width: 1.1rem;
		height: 1.1rem;
		border-radius: 50%;
		background: var(--color-on-dark);
	}
	.node b {
		position: absolute;
		bottom: 1.9rem;
		left: 0;
		translate: -50% 0;
	}
	.travel {
		position: absolute;
		left: calc(var(--q) * 100%);
		top: 4.5rem;
		translate: -50% -50%;
	}
	.aside {
		position: absolute;
		left: 50%;
		top: 7.6rem;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.6rem;
		width: 14rem;
		margin-left: -7rem;
		opacity: clamp(0, (var(--q) - 0.5) * 4, 1);
	}
	.aside::before {
		content: '';
		position: absolute;
		bottom: calc(100% + 0.25rem);
		height: 2.5rem;
		border-left: 1.5px dashed rgb(255 255 255 / 0.5);
	}
	.aside i {
		width: 0.9rem;
		height: 0.9rem;
		border: 1.5px dashed rgb(255 255 255 / 0.8);
		border-radius: 50%;
	}

	.spokes {
		width: min(46rem, 80vw);
		height: min(28rem, 50vh);
	}
	.spokes svg {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		overflow: visible;
	}
	.spokes line {
		stroke: var(--color-on-dark);
		stroke-width: 1.5;
		vector-effect: non-scaling-stroke;
		/* Each line fades in as its turn comes. */
		opacity: clamp(0, var(--q) * 9 - var(--i), 1);
	}
	.spoke {
		position: absolute;
		--on: clamp(0, var(--q) * 9 - var(--i) - 0.4, 1);
	}
	.spoke i {
		position: absolute;
		left: -0.5rem;
		top: -0.5rem;
		width: 1rem;
		height: 1rem;
		border: 1.5px solid var(--color-on-dark);
		border-radius: 50%;
		background: color-mix(
			in srgb,
			var(--color-on-dark) calc(var(--on) * 100%),
			var(--color-slate-deep)
		);
	}
	.spoke b {
		position: absolute;
		top: -0.7rem;
		opacity: calc(0.45 + var(--on) * 0.55);
	}
	.spoke.right b {
		left: 1.1rem;
	}
	.spoke.left b {
		right: 1.1rem;
	}
	.spoke.top b {
		top: -2.2rem;
		left: 0;
		translate: -50% 0;
	}
	.spoke.bottom b {
		top: 0.9rem;
		left: 0;
		translate: -50% 0;
	}
	.centre {
		position: absolute;
		left: 50%;
		top: 50%;
		translate: -50% -50%;
	}

	.gst {
		width: min(38rem, 84vw);
	}
	.sum {
		font-size: 1.125rem;
		font-weight: 550;
		text-align: center;
	}
	.bar {
		margin-top: 1.5rem;
	}
	.bar p {
		margin-bottom: 0.5rem;
	}
	.box {
		display: flex;
		/* Drawn from the left; the amounts stay put while the line reaches them. */
		clip-path: inset(0 calc((1 - var(--q)) * 100%) 0 0);
		border: 1.5px solid var(--color-on-dark);
		overflow: hidden;
	}
	.box span {
		flex: 1;
		min-width: 0;
		padding: 1rem 0.9rem;
		white-space: nowrap;
	}
	.box span + span {
		border-left: 1.5px solid var(--color-on-dark);
	}
	.box b {
		margin-left: 0.35rem;
		font-size: 1.125rem;
		font-variant-numeric: tabular-nums;
		color: var(--color-on-dark-brand);
	}
	.dashed {
		border-style: dashed;
	}

	/* Clear of the button that floats at the bottom. */
	@media (max-width: 1023px) {
		.words {
			bottom: 5.5rem;
		}
	}
	@media (max-width: 767px) {
		.ring img {
			--reach: calc(0.96 + var(--in) * 0.04 + var(--out) * 1.5);
			width: calc((15 + var(--size) * 4) * 1vw);
			transform: translate(
					calc(cos(var(--a)) * 45vw * var(--reach)),
					calc(sin(var(--a)) * 35vh * var(--reach))
				)
				scale(calc(0.7 + var(--in) * 0.3 + var(--out) * 0.6));
		}
		.figure {
			top: 35%;
			font-size: 0.8125rem;
		}
		.flow {
			width: 62vw;
		}
		.node b {
			width: 6.5rem;
			white-space: normal;
			text-align: center;
		}
		.spokes {
			width: 88vw;
			height: 44vh;
		}
		.spoke.right b,
		.spoke.left b {
			top: 0.85rem;
			left: 0;
			right: auto;
			translate: -50% 0;
		}
	}

	/* Reduced motion: nothing pins or grows; each part is an ordinary screen. */
	@media (prefers-reduced-motion: reduce) {
		.pin {
			--p: 1;
			height: auto;
			margin-top: 0;
		}
		.stage {
			position: relative;
		}
		.first .stage {
			height: auto;
		}
		.question,
		.grow {
			position: relative;
			height: 100svh;
		}
		.question {
			--p: 0.2;
		}
		.answer {
			display: none;
		}
	}
</style>
