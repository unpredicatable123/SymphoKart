<script lang="ts">
	import Logo from '$lib/components/Logo.svelte';
	import LogoMark from '$lib/components/LogoMark.svelte';
	import Icon from '$lib/components/Icon.svelte';

	let { data } = $props();

	// Until the signup form (Phase 4, with Sympho Admin) is live, early access is by email.
	const contact =
		'mailto:team@symphozen.com?subject=' + encodeURIComponent('SymphoKart early access');

	const features = [
		{
			icon: 'storefront',
			title: 'Your own store and address',
			body: 'A store at yourname.symphokart.com, or on your own domain. Your products, orders and customers are seen by no other store.'
		},
		{
			icon: 'account_balance',
			title: 'Paid straight to you',
			body: 'Customers pay with UPI, cards or netbanking through your own Razorpay account. The money never passes through us.'
		},
		{
			icon: 'receipt_long',
			title: 'GST invoices built in',
			body: 'HSN/SAC codes and GST rates on every product, CGST/SGST or IGST worked out per order, and tax invoices and credit notes made for you.'
		},
		{
			icon: 'local_shipping',
			title: 'Orders, shipping and returns',
			body: 'Pack and ship with any courier, add the tracking link, and handle refunds, returns and exchanges from one order page.'
		},
		{
			icon: 'sell',
			title: 'Offers and coupons',
			body: 'Coupon codes and automatic discounts with minimum spends, dates and usage limits. GST is charged on the discounted price.'
		},
		{
			icon: 'group',
			title: 'Your team, with the right access',
			body: 'Invite staff as Manager, Orders or Catalog. Payment keys and publishing stay with you.'
		}
	];

	const steps = [
		{
			title: 'We set up your store',
			body: 'Our team creates your store and its address, and emails you an invite.'
		},
		{
			title: 'Add products and connect Razorpay',
			body: 'Enter your business and GSTIN, add products with photos and stock, and link your own Razorpay account.'
		},
		{
			title: 'Publish',
			body: 'Pick a theme, design your home page and go live when you are ready.'
		},
		{
			title: 'Sell and get paid',
			body: 'Orders arrive in your admin with the GST invoice ready. The payment is already in your account.'
		}
	];

	const faqs = [
		{
			q: 'Do you take a commission on my sales?',
			a: 'No. SymphoKart charges one monthly subscription. Every rupee your customers pay goes to your own payment account.'
		},
		{
			q: 'Who holds the money?',
			a: 'You do. Payments go through your own Razorpay account, and refunds come from it too. Your Razorpay key secret is stored encrypted and never shown in the browser.'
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

	const h2 =
		'mt-3 text-[clamp(1.75rem,3.4vw,2.5rem)] leading-tight font-semibold tracking-[-0.03em] text-ink';
	const primary =
		'interactive inline-flex h-11 items-center gap-2 rounded-xl bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-mid';
</script>

<svelte:head>
	<title>SymphoKart · Online stores for Indian businesses</title>
	<meta
		name="description"
		content="Run your own online store with your own payment gateway and GST invoices built in. One monthly subscription, no commission on sales."
	/>
</svelte:head>

<div class="min-h-dvh bg-canvas">
	<header class="sticky top-0 z-20 border-b border-line/70 bg-canvas/85 backdrop-blur">
		<div class="mx-auto flex h-16 max-w-6xl items-center justify-between gap-6 px-5 sm:px-8">
			<a href="/" aria-label="SymphoKart home"><Logo height={40} /></a>
			<nav class="hidden items-center gap-7 text-sm text-ink-soft md:flex" aria-label="Sections">
				<a href="#features" class="hover:text-ink">Features</a>
				<a href="#how" class="hover:text-ink">How it works</a>
				<a href="#pricing" class="hover:text-ink">Pricing</a>
				<a href="#faq" class="hover:text-ink">FAQ</a>
			</nav>
			<a
				href={contact}
				class="interactive inline-flex h-9 items-center rounded-xl bg-brand px-4 text-ui font-semibold text-white hover:bg-brand-mid"
			>
				Get early access
			</a>
		</div>
	</header>

	<main id="main-content">
		<!-- Hero -->
		<section
			class="mx-auto grid max-w-6xl items-center gap-14 px-5 pt-14 pb-20 sm:px-8 lg:grid-cols-[1.05fr_1fr] lg:pt-20"
		>
			<div class="reveal">
				<p
					class="inline-flex items-center gap-2 rounded-full border border-brand/25 bg-brand-soft px-3 py-1 text-xs font-medium text-brand-ink"
				>
					<span class="size-1.5 rounded-full bg-brand"></span>
					Coming soon · Built for India
				</p>
				<h1
					class="mt-5 text-[clamp(2.25rem,5.2vw,3.75rem)] leading-[1.03] font-semibold tracking-[-0.04em] text-ink"
				>
					Your own online store, <span class="text-brand-strong">
						paid straight to your account.
					</span>
				</h1>
				<p class="mt-6 max-w-xl text-[17px] leading-relaxed text-ink-mute">
					SymphoKart gives every business its own store, on its own address, with GST invoices built
					in. Customers pay through your own Razorpay account. We charge one monthly subscription
					and never take a commission.
				</p>
				<div class="mt-8 flex flex-wrap items-center gap-3">
					<a href={contact} class={primary}>
						Get early access <Icon name="arrow_forward" size={18} />
					</a>
					<a
						href="#how"
						class="interactive inline-flex h-11 items-center rounded-xl border border-line-2 bg-surface px-5 text-sm font-semibold text-ink hover:bg-surface-2"
					>
						See how it works
					</a>
				</div>
				<ul class="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-ui text-ink-mute">
					{#each ['0% commission', 'GST tax invoices', 'UPI, cards and netbanking'] as point (point)}
						<li class="inline-flex items-center gap-1.5">
							<Icon name="check_circle" size={16} class="text-brand-strong" />{point}
						</li>
					{/each}
				</ul>
			</div>

			<!-- Illustration: a store and its first paid order (decorative). -->
			<div class="reveal relative lg:pl-6" aria-hidden="true">
				<div class="card overflow-hidden shadow-lg">
					<div class="flex items-center gap-2 border-b border-line bg-surface-2 px-4 py-2.5">
						<span class="flex gap-1.5">
							<span class="size-2.5 rounded-full bg-line-2"></span>
							<span class="size-2.5 rounded-full bg-line-2"></span>
							<span class="size-2.5 rounded-full bg-line-2"></span>
						</span>
						<span
							class="ml-2 flex-1 truncate rounded-lg bg-surface px-3 py-1 font-mono text-[11px] text-ink-mute"
						>
							chaihouse.symphokart.com
						</span>
					</div>
					<div class="p-5 sm:pb-12">
						<div class="flex items-center justify-between">
							<p class="text-sm font-semibold text-ink">Chai House</p>
							<span class="inline-flex items-center gap-1 text-xs text-ink-mute">
								<Icon name="shopping_bag" size={15} /> Cart
							</span>
						</div>
						<div class="mt-4 rounded-xl bg-brand-soft px-4 py-5">
							<p class="text-[11px] font-semibold tracking-[0.06em] text-brand-ink uppercase">
								Festive offer
							</p>
							<p class="mt-1 text-lg font-semibold tracking-tight text-ink">
								10% off loose-leaf tea
							</p>
						</div>
						<div class="mt-4 grid grid-cols-3 gap-3">
							{#each [{ n: 'Masala Chai', p: '₹249' }, { n: 'Assam Gold', p: '₹599' }, { n: 'Clay Cups', p: '₹349' }] as item (item.n)}
								<div>
									<div class="grid aspect-square place-items-center rounded-xl bg-surface-2">
										<LogoMark size={26} class="text-line-2" />
									</div>
									<p class="mt-2 truncate text-xs font-medium text-ink">{item.n}</p>
									<p class="text-xs text-ink-mute">{item.p}</p>
								</div>
							{/each}
						</div>
					</div>
				</div>

				<div
					class="card mt-4 flex items-center gap-3 p-4 shadow-md sm:absolute sm:-bottom-8 sm:-left-2 sm:mt-0 sm:w-72"
				>
					<span class="grid size-9 shrink-0 place-items-center rounded-full bg-brand-soft">
						<Icon name="payments" size={18} class="text-brand-strong" />
					</span>
					<div class="min-w-0">
						<p class="text-ui font-semibold text-ink">Order #1042 paid · ₹1,249</p>
						<p class="truncate text-xs text-ink-mute">Sent to your Razorpay account</p>
					</div>
				</div>
				<div
					class="card hidden items-center gap-3 p-4 shadow-md sm:absolute sm:-top-6 sm:-right-3 sm:flex"
				>
					<Icon name="receipt_long" size={18} class="text-brand-strong" />
					<div>
						<p class="text-ui font-semibold text-ink">Tax invoice ready</p>
						<p class="font-mono text-[11px] text-ink-mute">INV/26-27/00042</p>
					</div>
				</div>
			</div>
		</section>

		<!-- Features -->
		<section id="features" class="scroll-mt-20 border-y border-line bg-surface">
			<div class="mx-auto max-w-6xl px-5 py-20 sm:px-8">
				<div class="max-w-2xl">
					<p class="eyebrow text-brand-strong">Everything to sell online</p>
					<h2 class={h2}>A complete store, not just a page with a buy button.</h2>
					<p class="mt-4 text-base leading-relaxed text-ink-mute">
						From the first product to the GST invoice and the return, it is all in your own admin.
					</p>
				</div>
				<ul class="stagger mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
					{#each features as f (f.title)}
						<li class="rounded-2xl border border-line bg-canvas p-6">
							<span class="grid size-10 place-items-center rounded-xl bg-brand-soft">
								<Icon name={f.icon} size={20} class="text-brand-strong" />
							</span>
							<h3 class="mt-4 text-[15px] font-semibold text-ink">{f.title}</h3>
							<p class="mt-2 text-sm leading-relaxed text-ink-mute">{f.body}</p>
						</li>
					{/each}
				</ul>
				<p class="mt-8 text-sm text-ink-mute">
					Also included: storefront themes, a home page you design yourself, product reviews from
					verified buyers, search with filters, and customer accounts with saved addresses.
				</p>
			</div>
		</section>

		<!-- How it works -->
		<section id="how" class="mx-auto max-w-6xl scroll-mt-20 px-5 py-20 sm:px-8">
			<div class="max-w-2xl">
				<p class="eyebrow text-brand-strong">How it works</p>
				<h2 class={h2}>From invite to first order in four steps.</h2>
			</div>
			<ol class="mt-12 grid gap-8 sm:grid-cols-2 md:grid-cols-4">
				{#each steps as s, i (s.title)}
					<li>
						<span
							class="grid size-9 place-items-center rounded-full border border-brand/30 bg-brand-soft text-sm font-semibold text-brand-ink tabular-nums"
						>
							{i + 1}
						</span>
						<h3 class="mt-4 text-[15px] font-semibold text-ink">{s.title}</h3>
						<p class="mt-2 text-sm leading-relaxed text-ink-mute">{s.body}</p>
					</li>
				{/each}
			</ol>
		</section>

		<!-- Pricing principle (no prices until launch) -->
		<section id="pricing" class="mx-auto max-w-6xl scroll-mt-20 px-5 pb-20 sm:px-8">
			<div
				class="grid overflow-hidden rounded-3xl bg-slate-deep text-on-dark md:grid-cols-[1fr_1.3fr]"
			>
				<div class="border-b border-white/10 p-8 sm:p-10 md:border-r md:border-b-0">
					<p class="eyebrow text-on-dark-brand">Pricing</p>
					<p
						class="mt-4 text-[clamp(3.5rem,8vw,5rem)] leading-none font-semibold tracking-[-0.05em]"
					>
						0%
					</p>
					<p class="mt-2 text-lg font-medium">commission on your sales</p>
				</div>
				<div class="p-8 sm:p-10">
					<h2 class="text-2xl font-semibold tracking-[-0.02em]">
						One monthly subscription. That is all.
					</h2>
					<p class="mt-4 leading-relaxed text-on-dark-mute">
						You pay SymphoKart a flat monthly fee for your store. Your customers' payments go to
						your own Razorpay account, so a big sale never costs you more. Plans and prices will be
						announced at launch.
					</p>
					<a
						href={contact}
						class="interactive mt-7 inline-flex h-11 items-center gap-2 rounded-xl bg-white px-5 text-sm font-semibold text-slate-deep hover:bg-on-dark"
					>
						Ask about early access <Icon name="arrow_forward" size={18} />
					</a>
				</div>
			</div>
		</section>

		<!-- FAQ -->
		<section id="faq" class="scroll-mt-20 border-t border-line bg-surface">
			<div class="mx-auto grid max-w-6xl gap-10 px-5 py-20 sm:px-8 lg:grid-cols-[1fr_1.6fr]">
				<div>
					<p class="eyebrow text-brand-strong">Questions</p>
					<h2 class={h2}>Good to know</h2>
					<p class="mt-4 text-sm leading-relaxed text-ink-mute">
						Something else? Write to us at
						<a class="link-underline text-ink" href={contact}>team@symphozen.com</a>.
					</p>
				</div>
				<div class="divide-y divide-line border-y border-line">
					{#each faqs as f (f.q)}
						<details class="group py-5">
							<summary
								class="flex cursor-pointer list-none items-center justify-between gap-4 text-[15px] font-semibold text-ink [&::-webkit-details-marker]:hidden"
							>
								{f.q}
								<Icon
									name="add"
									size={20}
									class="shrink-0 text-ink-mute transition-transform group-open:rotate-45"
								/>
							</summary>
							<p class="mt-3 max-w-2xl text-sm leading-relaxed text-ink-mute">{f.a}</p>
						</details>
					{/each}
				</div>
			</div>
		</section>

		<!-- Closing call to action -->
		<section class="mx-auto max-w-6xl px-5 py-20 text-center sm:px-8">
			<LogoMark size={56} class="mx-auto text-brand-strong" />
			<h2 class="mx-auto max-w-2xl {h2} mt-5">Ready to open your store?</h2>
			<p class="mx-auto mt-4 max-w-xl text-base text-ink-mute">
				We are onboarding our first merchants. Tell us about your business and we will set you up.
			</p>
			<a href={contact} class="{primary} mt-8">
				Get early access <Icon name="arrow_forward" size={18} />
			</a>
		</section>

		{#if data.devLinks}
			<div class="mx-auto max-w-6xl px-5 pb-12 sm:px-8">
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
	</main>

	<footer class="border-t border-line">
		<div
			class="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-8 text-xs text-ink-mute sm:px-8"
		>
			<Logo height={24} />
			<p>© {new Date().getFullYear()} SymphoZen Labs · Made in India</p>
		</div>
	</footer>
</div>
