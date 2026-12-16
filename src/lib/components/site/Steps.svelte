<script lang="ts">
	import { photo, type SitePhoto } from '$lib/site-photos';

	/** From signup to the first order: the photo beside the list follows the step being read. */
	const steps: { title: string; body: string; photo: SitePhoto }[] = [
		{
			title: 'Choose a name and a plan',
			body: 'Pick your store’s name and address, and pay by UPI. We confirm the payment and email your setup link.',
			photo: 'sewing'
		},
		{
			title: 'Add products and Razorpay',
			body: 'Enter your business details and GSTIN, add products with photos and stock, and connect your own Razorpay account.',
			photo: 'soap'
		},
		{
			title: 'Pick a theme and publish',
			body: 'Set your logo, home page and delivery charge. Preview it all, then go live when you are ready.',
			photo: 'powder'
		},
		{
			title: 'Sell and get paid',
			body: 'Orders arrive in your admin with the GST invoice ready. The payment goes to your own account.',
			photo: 'bangles'
		}
	];

	let at = $state(0);

	/** The step crossing the middle of the window is the one being read. */
	function reading(node: HTMLElement, i: number) {
		const io = new IntersectionObserver(([e]) => e?.isIntersecting && (at = i), {
			rootMargin: '-45% 0px -45% 0px'
		});
		io.observe(node);
		return { destroy: () => io.disconnect() };
	}
</script>

<div
	class="mx-auto grid max-w-6xl gap-x-16 px-5 sm:px-8 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1fr)]"
>
	<div class="hidden lg:block" aria-hidden="true">
		<div class="frame">
			{#each steps as s, i (s.photo)}
				<img src={photo(s.photo)} alt="" loading="lazy" class:is-on={i <= at} />
			{/each}
		</div>
	</div>
	<ol>
		{#each steps as s, i (s.title)}
			<li class="step" class:is-on={i === at} use:reading={i}>
				<img src={photo(s.photo)} alt="" loading="lazy" class="mb-6 w-full lg:hidden" />
				<span class="font-mono text-ui text-ink-mute">{i + 1}</span>
				<h3>{s.title}</h3>
				<p>{s.body}</p>
			</li>
		{/each}
	</ol>
</div>

<style>
	.frame {
		position: sticky;
		top: 14vh;
		height: 72vh;
		overflow: hidden;
	}
	.frame img {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		object-fit: cover;
		clip-path: inset(100% 0 0 0);
		transition: clip-path 0.9s cubic-bezier(0.7, 0, 0.2, 1);
	}
	.frame img.is-on {
		clip-path: inset(0);
	}
	.step {
		padding-block: 2.5rem;
		border-top: 1px solid var(--color-line-2);
	}
	.step h3 {
		margin-top: 0.75rem;
		font-size: clamp(1.75rem, 3.4vw, 2.75rem);
		font-weight: 550;
		line-height: 1.08;
		letter-spacing: -0.035em;
		text-wrap: balance;
	}
	.step p {
		margin-top: 1rem;
		max-width: 30rem;
		font-size: 1.0625rem;
		line-height: 1.6;
		color: var(--color-ink-mute);
	}
	@media (min-width: 1024px) {
		.step {
			display: flex;
			flex-direction: column;
			justify-content: center;
			min-height: 58vh;
		}
		/* The others step back by colour, so every line stays readable. */
		.step h3 {
			transition: color 0.45s var(--ease-out-soft);
			color: var(--color-ink-mute);
		}
		.step.is-on h3 {
			color: var(--color-ink);
		}
	}
</style>
