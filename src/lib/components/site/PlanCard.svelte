<script lang="ts">
	import { prefersReducedMotion, Tween } from 'svelte/motion';
	import { cubicOut } from 'svelte/easing';
	import Icon from '$lib/components/Icon.svelte';
	import { formatRupees } from '$lib/format';
	import {
		durationLabel,
		monthlyPaise,
		percentText,
		planSaving,
		priceBreakdown,
		type Plan
	} from '$lib/plans';
	import { scenePhoto } from '$lib/site-photos';

	/**
	 * The subscription as one card: pick how long, and the price, GST and saving
	 * count to their new values. It is a plain form that opens /signup with the
	 * plan, so it works before the page's scripts have loaded.
	 */
	let { plans }: { plans: Plan[] } = $props();

	/** Starts on the plan that saves the most, or the first one. */
	// svelte-ignore state_referenced_locally
	let chosen = $state(
		plans.reduce((top, p) =>
			planSaving(p, plans).percent > planSaving(top, plans).percent ? p : top
		).id
	);
	const index = $derived(
		Math.max(
			0,
			plans.findIndex((p) => p.id === chosen)
		)
	);
	const plan = $derived(plans[index]!);
	const saving = $derived(planSaving(plan, plans));
	const price = $derived(priceBreakdown(plan));
	/** What the same months cost one at a time. */
	const separately = $derived(price.pricePaise + saving.paise);

	const target = $derived({
		month: monthlyPaise(plan),
		price: price.listPaise,
		discount: price.discountPaise,
		gst: price.gstPaise,
		total: price.totalPaise
	});
	const shown = Tween.of(() => target, { duration: 650, easing: cubicOut });
	$effect(() => {
		if (prefersReducedMotion.current) shown.set(target, { duration: 0 });
	});
	/** Whole rupees while counting; the exact amount once it lands. */
	const money = (now: number, end: number) =>
		formatRupees(Math.abs(now - end) < 100 ? end : Math.round(now / 100) * 100);

	/** The card leans towards the mouse, and a soft light follows it. */
	function lean(e: PointerEvent & { currentTarget: HTMLElement }) {
		if (e.pointerType !== 'mouse' || prefersReducedMotion.current) return;
		const r = e.currentTarget.getBoundingClientRect();
		const x = (e.clientX - r.left) / r.width;
		const y = (e.clientY - r.top) / r.height;
		const s = e.currentTarget.style;
		s.setProperty('--x', x.toFixed(3));
		s.setProperty('--y', y.toFixed(3));
		s.setProperty('--lit', '1');
	}
	function rest(e: PointerEvent & { currentTarget: HTMLElement }) {
		const s = e.currentTarget.style;
		s.setProperty('--x', '0.5');
		s.setProperty('--y', '0.5');
		s.setProperty('--lit', '0');
	}
</script>

<form action="/signup" method="get" class="plans" style="--n: {plans.length}; --i: {index}">
	<fieldset class="picker">
		<legend>How long for?</legend>
		<div class="options">
			<span class="slide" aria-hidden="true"></span>
			{#each plans as p (p.id)}
				{@const saves = planSaving(p, plans).percent}
				<label class="option">
					<input type="radio" name="plan" value={p.id} bind:group={chosen} class="sr-only" />
					<span class="name">{p.name}</span>
					<span class="save">
						{p.discountBp > 0
							? `${percentText(p.discountBp)}% off`
							: saves > 0
								? `Save ${saves}%`
								: ''}
					</span>
					<span class="sum">{formatRupees(priceBreakdown(p).pricePaise)}</span>
				</label>
			{/each}
		</div>
	</fieldset>

	<div class="ticket" role="presentation" onpointermove={lean} onpointerleave={rest}>
		<div class="strip" aria-hidden="true">
			<img {...scenePhoto('yarn')} sizes="50rem" alt="" loading="lazy" />
		</div>
		<div class="inside">
			<p class="for">SymphoKart for {durationLabel(plan.months)}</p>
			<p class="month" aria-hidden="true">
				<span>{money(shown.current.month, target.month)}</span> a month
			</p>
			<p class="sr-only" aria-live="polite">
				{plan.name}: {formatRupees(target.month)} a month. {formatRupees(target.total)} to pay, including
				GST.
			</p>

			<div class="saving">
				<div class="bar" aria-hidden="true">
					<span style="--part: {price.pricePaise / separately}"></span>
				</div>
				<p>
					{#if saving.paise > 0}
						<b>You save {formatRupees(saving.paise)}</b> on paying monthly ({formatRupees(
							separately
						)})
					{:else}
						It ends by itself. Renew only if you want to.
					{/if}
				</p>
			</div>

			<dl>
				<div>
					<dt>Plan</dt>
					<dd>{money(shown.current.price, target.price)}</dd>
				</div>
				{#if price.discountPaise > 0}
					<div>
						<dt>Discount ({percentText(plan.discountBp)}%)</dt>
						<dd>- {money(shown.current.discount, target.discount)}</dd>
					</div>
				{/if}
				<div>
					<dt>GST ({percentText(price.gstRateBp)}%)</dt>
					<dd>{money(shown.current.gst, target.gst)}</dd>
				</div>
				<div class="total">
					<dt>To pay, by UPI</dt>
					<dd>{money(shown.current.total, target.total)}</dd>
				</div>
			</dl>

			<button type="submit" class="interactive go">
				Start with {plan.name}
				<Icon name="arrow_forward" size={19} />
			</button>
		</div>
	</div>
</form>

<style>
	.plans {
		display: grid;
		gap: 1.25rem;
		max-width: 68rem;
		margin-inline: auto;
		padding-inline: 1.25rem;
		font-variant-numeric: tabular-nums;
	}

	/* ---- How long ---- */
	.picker {
		min-width: 0;
	}
	legend {
		padding: 0;
		font-size: 1.0625rem;
		font-weight: 550;
		color: var(--color-ink);
	}
	.options {
		position: relative;
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 0.5rem;
		margin-top: 0.875rem;
	}
	.slide {
		display: none;
	}
	.option {
		position: relative;
		display: grid;
		align-content: center;
		min-height: 3.75rem;
		padding: 0.5rem 0.75rem;
		border: 1px solid var(--color-line-2);
		border-radius: 0.875rem;
		color: var(--color-ink);
		cursor: pointer;
		transition:
			color 0.3s var(--ease-out-soft),
			background-color 0.3s var(--ease-out-soft),
			border-color 0.3s var(--ease-out-soft);
	}
	.option:has(:checked) {
		border-color: var(--color-brand);
		background: var(--color-brand);
		color: #fff;
	}
	.option:has(:focus-visible) {
		outline: 2px solid var(--color-brand);
		outline-offset: 2px;
	}
	.name {
		font-weight: 550;
		letter-spacing: -0.02em;
		overflow-wrap: anywhere;
	}
	.save {
		font-size: 0.8125rem;
		color: var(--color-brand-strong);
		transition: color 0.3s var(--ease-out-soft);
	}
	.save:empty {
		display: none;
	}
	.option:has(:checked) .save {
		color: #fff;
	}
	.sum {
		display: none;
	}

	/* ---- The card ---- */
	.ticket {
		--x: 0.5;
		--y: 0.5;
		--lit: 0;
		position: relative;
		display: grid;
		grid-template-columns: 2rem minmax(0, 1fr);
		overflow: hidden;
		border-radius: 1.5rem;
		background: var(--color-brand-ink);
		color: var(--color-on-dark);
		box-shadow: 0 30px 60px -30px rgb(22 61 34 / 0.55);
		transform: perspective(1400px) rotateX(calc((0.5 - var(--y)) * 5deg))
			rotateY(calc((var(--x) - 0.5) * 6deg));
		transition: transform 0.5s var(--ease-out-soft);
	}
	.ticket::after {
		content: '';
		position: absolute;
		inset: 0;
		pointer-events: none;
		background: radial-gradient(
			26rem circle at calc(var(--x) * 100%) calc(var(--y) * 100%),
			rgb(191 232 199 / 0.2),
			transparent 70%
		);
		opacity: var(--lit);
		transition: opacity 0.4s var(--ease-out-soft);
	}
	.strip {
		position: relative;
	}
	/* The yarn runs past the slot, one colour to each plan. */
	.strip img {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		max-width: none;
		object-fit: cover;
		object-position: calc((var(--i) + 0.5) / var(--n) * 100%) 50%;
		transition: object-position 0.8s var(--ease-spring);
	}
	.inside {
		position: relative;
		z-index: 1;
		min-width: 0;
		padding: 1.5rem 1.25rem 1.25rem;
	}
	.for {
		font-size: 0.9375rem;
		color: var(--color-on-dark-brand);
	}
	.month {
		display: flex;
		align-items: baseline;
		gap: 0.6rem;
		margin-top: 0.5rem;
		white-space: nowrap;
		font-size: 1.0625rem;
		color: var(--color-on-dark-brand);
	}
	.month span {
		font-size: clamp(3.1rem, 6vw, 5.5rem);
		font-weight: 600;
		line-height: 1;
		letter-spacing: -0.055em;
		color: #fff;
	}
	.saving {
		margin-top: 1.5rem;
		font-size: 0.9375rem;
	}
	.saving p {
		min-height: 2.9em;
		margin-top: 0.625rem;
		line-height: 1.45;
		text-wrap: pretty;
	}
	.saving b {
		font-weight: 600;
		color: var(--color-on-dark-brand);
	}
	/* The whole bar is the price paid monthly; the empty end is the saving. */
	.bar {
		height: 0.75rem;
		border: 1px dashed rgb(191 232 199 / 0.55);
		border-radius: 999px;
		overflow: hidden;
	}
	.bar span {
		display: block;
		height: 100%;
		border-radius: inherit;
		background: var(--color-on-dark-brand);
		transform-origin: left;
		width: calc(var(--part) * 100%);
		transition: width 0.65s var(--ease-spring);
	}
	dl {
		margin-top: 1rem;
		font-size: 0.9375rem;
	}
	dl div {
		display: flex;
		justify-content: space-between;
		gap: 1rem;
		padding-block: 0.4rem;
	}
	dt {
		color: var(--color-on-dark);
	}
	.total {
		margin-top: 0.4rem;
		padding-top: 0.8rem;
		border-top: 1px solid rgb(191 232 199 / 0.25);
		font-size: 1.1875rem;
		font-weight: 600;
	}
	.go {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.5rem;
		width: 100%;
		min-height: 3.25rem;
		margin-top: 1.25rem;
		padding: 0.75rem 1.5rem;
		border-radius: 999px;
		background: #fff;
		font-weight: 600;
		color: var(--color-brand-ink);
	}
	.go:hover {
		background: var(--color-on-dark-brand);
	}
	.go:focus-visible {
		outline: 2px solid #fff;
		outline-offset: 3px;
	}

	@media (min-width: 640px) {
		.plans {
			padding-inline: 2rem;
		}
		.inside {
			padding: 2.25rem 2.25rem 2rem;
		}
	}

	/* Side by side: the choice is a list, and one highlight slides along it. */
	@media (min-width: 900px) {
		.plans {
			grid-template-columns: minmax(0, 5fr) minmax(0, 6fr);
			gap: 3.5rem;
			align-items: center;
		}
		legend {
			padding-left: 1.25rem;
		}
		.options {
			grid-template-columns: none;
			grid-auto-rows: 1fr;
			gap: 0;
		}
		.slide {
			position: absolute;
			inset: 0 0 auto;
			display: block;
			height: calc(100% / var(--n));
			border-radius: 1rem;
			background: var(--color-brand-soft);
			transform: translateY(calc(var(--i) * 100%));
			transition: transform 0.5s var(--ease-spring);
		}
		.option {
			grid-template-columns: minmax(0, 1fr) auto 6rem;
			align-items: center;
			gap: 1rem;
			min-height: 4.5rem;
			padding: 0.75rem 1.25rem;
			border: 0;
			border-radius: 1rem;
			color: var(--color-ink-mute);
		}
		.option:hover {
			color: var(--color-ink);
		}
		.option:has(:checked) {
			background: none;
			color: var(--color-brand-ink);
		}
		.name {
			font-size: 1.75rem;
			letter-spacing: -0.035em;
		}
		.save:empty {
			display: block;
		}
		.option:has(:checked) .save {
			color: var(--color-brand-strong);
		}
		.sum {
			display: block;
			text-align: right;
		}
		.ticket {
			grid-template-columns: 4.5rem minmax(0, 1fr);
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.slide,
		.ticket,
		.strip img,
		.bar span {
			transition: none;
		}
	}
</style>
