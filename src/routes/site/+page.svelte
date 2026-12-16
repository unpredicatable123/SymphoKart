<script lang="ts">
	import Icon from '$lib/components/Icon.svelte';
	import Closing from '$lib/components/site/Closing.svelte';
	import Drift from '$lib/components/site/Drift.svelte';
	import Included from '$lib/components/site/Included.svelte';
	import Opening from '$lib/components/site/Opening.svelte';
	import PlanCard from '$lib/components/site/PlanCard.svelte';
	import SiteShell from '$lib/components/site/SiteShell.svelte';
	import Steps from '$lib/components/site/Steps.svelte';
	import Story from '$lib/components/site/Story.svelte';
	import ThemeReel from '$lib/components/site/ThemeReel.svelte';
	import { chapterNumber, siteCta, SUPPORT_EMAIL } from '$lib/site';

	let { data } = $props();

	/** The signup form, or an email to us while there is no plan on offer. */
	const cta = $derived(siteCta(data.open));

	const faqs = [
		{
			q: 'Do you take a commission on my sales?',
			a: 'No. You pay SymphoKart one subscription. Every rupee your customers pay goes to your own payment account.'
		},
		{
			q: 'Who holds the money?',
			a: 'You do. Payments go through your own Razorpay account, and refunds come from it too. Your Razorpay key secret is stored encrypted and never shown in the browser.'
		},
		{
			q: 'How do I pay for my plan?',
			a: 'By UPI, from any app. Scan the QR code after you sign up; the amount and reference are filled in. You get a GST tax invoice for every payment.'
		},
		{
			q: 'What happens when my plan ends?',
			a: 'We email you 5 days and 3 days before. Renew from your admin in a minute. If you do not, your store goes offline on the end date until you renew.'
		},
		{
			q: 'Can I use my own domain?',
			a: 'Yes. Connect a domain you own, such as mystore.com, with two DNS records. Your symphokart.com address keeps working as well.'
		},
		{
			q: 'I am not registered for GST. Can I still sell?',
			a: 'Yes. Sellers who are not registered charge no GST and get a simple bill. Registered sellers get full GST tax invoices and credit notes.'
		},
		{
			q: 'Do my customers need an account?',
			a: 'No. Guests can check out and open their order from the link in their email. Customers who sign up keep their orders, invoices and addresses in one place.'
		}
	];
</script>

<svelte:head>
	<title>SymphoKart · Online stores for Indian businesses</title>
	<meta
		name="description"
		content="Run your own online store with your own payment gateway and GST invoices built in. One subscription, no commission on sales."
	/>
</svelte:head>

{#snippet chapterHead(id: Parameters<typeof chapterNumber>[0], title: string, body?: string)}
	<div class="mx-auto max-w-3xl px-5 text-center sm:px-8">
		<p class="font-mono text-ui text-ink-mute">[{chapterNumber(id)}]</p>
		<h2
			class="mt-3 text-[clamp(2rem,4.2vw,3.5rem)] leading-[1.06] font-semibold tracking-[-0.04em] text-balance text-ink"
		>
			{title}
		</h2>
		{#if body}
			<p class="mx-auto mt-5 max-w-xl text-[17px] leading-relaxed text-pretty text-ink-mute">
				{body}
			</p>
		{/if}
	</div>
{/snippet}

<SiteShell {cta} story>
	<Opening {cta} />

	<section id="why">
		<div class="mx-auto mb-10 h-40 w-px bg-ink/70" aria-hidden="true"></div>
		{@render chapterHead(
			'why',
			'Selling online should not mean giving your shop away.',
			'No marketplace between you and your customers, and no cut of each sale. Your own name on the door, your own customer list, and payments that land in your own account.'
		)}
		<div class="pt-24 pb-4"><Drift /></div>
	</section>

	<Story />

	<section id="themes" class="pt-36">
		{@render chapterHead(
			'themes',
			'Five themes. Five different shops.',
			'Each has its own type, layout and motion, and shows your photos whole on every screen. Switch whenever you like: your products stay as they are.'
		)}
		<ThemeReel />
	</section>

	<section id="how" class="pt-28 pb-28">
		<div class="mb-20">
			{@render chapterHead('how', 'From signup to first order in four steps.')}
		</div>
		<Steps />
	</section>

	<section id="included" class="border-t border-line bg-surface">
		<div class="mx-auto max-w-6xl px-5 py-32 sm:px-8 sm:py-40">
			<h2 class="mb-8 font-mono text-ui font-normal tracking-normal text-ink-mute">
				[{chapterNumber('included')}] In every plan
			</h2>
			<Included />
		</div>
	</section>

	<!-- Pricing: the plans on offer in Sympho Admin -->
	<section id="pricing" class="py-32 sm:py-40">
		{@render chapterHead(
			'pricing',
			'One subscription. Keep every sale.',
			data.open
				? 'Every plan has every feature. A big sale never costs you more, because we take no commission.'
				: 'Plans are announced soon. Write to us and we will tell you first.'
		)}
		{#if data.open}
			<div class="mt-16"><PlanCard plans={data.plans} /></div>
			<p class="mx-auto mt-8 max-w-xl px-5 text-center text-sm text-pretty text-ink-mute">
				You get a GST tax invoice for every payment.
			</p>
		{:else}
			<p class="mt-8 text-center">
				<a
					href={cta.href}
					class="interactive inline-flex h-12 items-center gap-2 rounded-full bg-brand px-6 text-[15px] font-semibold text-white hover:bg-brand-mid"
				>
					{cta.label}
					<Icon name="arrow_forward" size={18} />
				</a>
			</p>
		{/if}
	</section>

	<section id="faq" class="border-t border-line bg-surface py-32 sm:py-40">
		{@render chapterHead('faq', 'Good to know')}
		<div class="mx-auto mt-14 max-w-3xl divide-y divide-line-2 border-y border-line-2 px-5 sm:px-0">
			{#each faqs as f (f.q)}
				<details class="group py-6">
					<summary
						class="flex cursor-pointer list-none items-center justify-between gap-6 text-lg font-semibold tracking-[-0.02em] text-ink [&::-webkit-details-marker]:hidden"
					>
						{f.q}
						<Icon
							name="add"
							size={22}
							class="shrink-0 text-ink-mute transition-transform duration-300 group-open:rotate-45"
						/>
					</summary>
					<p class="mt-3 max-w-2xl leading-relaxed text-ink-mute">{f.a}</p>
				</details>
			{/each}
		</div>
		<p class="mt-8 px-5 text-center text-sm text-ink-mute">
			Something else? Write to us at
			<a class="link-underline text-ink" href="mailto:{SUPPORT_EMAIL}">{SUPPORT_EMAIL}</a>.
		</p>
	</section>

	<Closing
		{cta}
		line={data.open
			? 'Choose a name, an address and a plan, then pay by UPI.'
			: 'We are onboarding our first merchants. Tell us about your business and we will set you up.'}
	/>

	{#if data.devLinks}
		<div class="mx-auto max-w-6xl px-5 py-10 sm:px-8">
			<div class="rounded-2xl border border-dashed border-line-2 p-5 text-ui text-ink-mute">
				<p class="eyebrow text-ink-mute">Development</p>
				<p class="mt-2">
					Sympho Admin: <a
						class="link-underline font-mono text-brand-strong"
						href={data.devLinks.admin}
					>
						{data.devLinks.admin}
					</a>
				</p>
				<p class="mt-1">
					A store's admin: <span class="font-mono">{data.devLinks.storeExample}</span>
				</p>
			</div>
		</div>
	{/if}
</SiteShell>
