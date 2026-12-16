<script lang="ts">
	import { tick } from 'svelte';
	import { enhance } from '$app/forms';
	import Alert from '$lib/components/Alert.svelte';
	import Button from '$lib/components/Button.svelte';
	import Icon from '$lib/components/Icon.svelte';
	import Photo from '$lib/components/storefront/Photo.svelte';
	import SelectField from '$lib/components/SelectField.svelte';
	import TextField from '$lib/components/TextField.svelte';
	import OrderTotals from '$lib/components/storefront/OrderTotals.svelte';
	import CouponBox from '$lib/components/storefront/CouponBox.svelte';
	import { computeTotals } from '$lib/commerce/tax';
	import { formatINR } from '$lib/format';

	let { data, form } = $props();

	type Payment = {
		orderId: string;
		number: number;
		keyId: string;
		razorpayOrderId: string;
		amountPaise: number;
	};

	const v = $derived(form && 'values' in form ? form.values : null);
	const errors = $derived<Record<string, string | undefined>>(
		form && 'errors' in form ? (form.errors as Record<string, string>) : {}
	);

	// A signed-in customer starts from their default saved address.
	// svelte-ignore state_referenced_locally
	const start = data.addresses[0];
	// svelte-ignore state_referenced_locally
	let chosen = $state<string>(v ? '' : (start?.id ?? ''));
	// svelte-ignore state_referenced_locally
	let addr = $state({
		name: v?.name ?? start?.name ?? data.prefill.name,
		phone: v?.phone ?? start?.phone ?? data.prefill.phone,
		line1: v?.line1 ?? start?.line1 ?? '',
		line2: v?.line2 ?? start?.line2 ?? '',
		city: v?.city ?? start?.city ?? '',
		pincode: v?.pincode ?? start?.pincode ?? ''
	});
	// svelte-ignore state_referenced_locally
	let stateCode = $state(v?.stateCode ?? start?.stateCode ?? '');

	function useAddress(id: string) {
		chosen = id;
		const a = data.addresses.find((x) => x.id === id);
		if (!a) {
			addr = {
				name: data.prefill.name,
				phone: data.prefill.phone,
				line1: '',
				line2: '',
				city: '',
				pincode: ''
			};
			stateCode = '';
			return;
		}
		addr = {
			name: a.name,
			phone: a.phone,
			line1: a.line1,
			line2: a.line2,
			city: a.city,
			pincode: a.pincode
		};
		stateCode = a.stateCode;
	}
	let submitting = $state(false);
	let paying = $state(false);
	let notice = $state<string | null>(null);
	let confirmForm: HTMLFormElement | undefined = $state();
	let confirmFields = $state({ orderId: '', order: '', payment: '', signature: '' });

	// The offer in use: as loaded, or as the server repriced it for the email entered.
	const pricing = $derived(
		form && 'repriced' in form && form.repriced
			? form.repriced
			: { offer: data.offer, discount: data.discount }
	);

	// The GST split for the chosen state, worked out the same way the server will.
	const totals = $derived(
		computeTotals(
			data.lines.map((l) => ({
				unitPricePaise: l.unitPricePaise,
				quantity: l.quantity,
				gstRateBp: l.gstRateBp
			})),
			{
				gstRegistered: data.settings.gstRegistered,
				pricesIncludeGst: data.settings.pricesIncludeGst,
				sellerStateCode: data.sellerStateCode,
				buyerStateCode: stateCode || null
			},
			{
				feePaise: data.settings.shippingFeePaise,
				freeOverPaise: data.settings.freeShippingOverPaise
			},
			pricing.discount
		)
	);

	type RazorpayInstance = { open(): void; on(event: string, cb: (r: unknown) => void): void };
	type RazorpayCtor = new (options: Record<string, unknown>) => RazorpayInstance;

	function loadRazorpay(): Promise<RazorpayCtor> {
		const w = window as unknown as { Razorpay?: RazorpayCtor };
		if (w.Razorpay) return Promise.resolve(w.Razorpay);
		return new Promise((resolve, reject) => {
			const s = document.createElement('script');
			s.src = 'https://checkout.razorpay.com/v1/checkout.js';
			s.onload = () => (w.Razorpay ? resolve(w.Razorpay) : reject(new Error('no Razorpay')));
			s.onerror = () => reject(new Error('blocked'));
			document.head.appendChild(s);
		});
	}

	async function pay(p: Payment, contact: { name: string; email: string; phone: string }) {
		paying = true;
		notice = null;
		let Razorpay: RazorpayCtor;
		try {
			Razorpay = await loadRazorpay();
		} catch {
			paying = false;
			notice = 'The payment window could not load. Check your connection and try again.';
			return;
		}
		const root = document.querySelector('[data-store-theme]') ?? document.documentElement;
		const color = getComputedStyle(root).getPropertyValue('--color-brand').trim() || '#2f7b45';

		const rzp = new Razorpay({
			key: p.keyId,
			order_id: p.razorpayOrderId,
			amount: p.amountPaise,
			currency: 'INR',
			name: data.store.name,
			description: `Order #${p.number}`,
			prefill: { name: contact.name, email: contact.email, contact: contact.phone },
			theme: { color },
			handler: (r: {
				razorpay_payment_id: string;
				razorpay_order_id: string;
				razorpay_signature: string;
			}) => {
				confirmFields = {
					orderId: p.orderId,
					order: r.razorpay_order_id,
					payment: r.razorpay_payment_id,
					signature: r.razorpay_signature
				};
				// Let the hidden fields render, then post them for the server to verify.
				tick().then(() => confirmForm?.submit());
			},
			modal: {
				ondismiss: () => {
					paying = false;
					notice = 'The payment was not completed. Your cart is saved, so you can try again.';
				}
			}
		});
		rzp.on('payment.failed', () => {
			notice = 'The payment did not go through. You can try again or use another method.';
		});
		rzp.open();
	}
</script>

<svelte:head>
	<title>Checkout · {data.store.name}</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<div class="mx-auto max-w-6xl px-4 pt-8 sm:px-8">
	<h1 class="text-2xl font-semibold tracking-[-0.025em] text-ink">Checkout</h1>

	{#if data.testMode}
		<div class="mt-4">
			<Alert tone="warning">
				This store is in test mode: payments are simulated and no real money moves.
			</Alert>
		</div>
	{/if}

	<div class="mt-6 grid gap-8 lg:grid-cols-[1fr_22rem]">
		<form
			method="POST"
			action="?/place"
			class="space-y-6"
			use:enhance={({ formData }) => {
				submitting = true;
				notice = null;
				const contact = {
					name: String(formData.get('name') ?? ''),
					email: String(formData.get('email') ?? ''),
					phone: String(formData.get('phone') ?? '')
				};
				return async ({ result, update }) => {
					submitting = false;
					await update({ reset: false, invalidateAll: false });
					if (result.type === 'success' && result.data?.payment) {
						await pay(result.data.payment as Payment, contact);
					}
				};
			}}
		>
			<input type="hidden" name="offerId" value={pricing.offer?.id ?? ''} />
			<section class="rounded-2xl border border-line bg-surface p-5 shadow-sm sm:p-6">
				<h2 class="font-semibold text-ink">Contact</h2>
				{#if !data.customer}
					<p class="mt-1 text-sm text-ink-mute">
						Have an account? <a
							href="/account/login?next=/checkout"
							class="font-medium text-brand-strong hover:underline"
						>
							Sign in
						</a>
						to see your orders later. You can also check out as a guest.
					</p>
				{/if}
				<div class="mt-4 grid gap-4 sm:grid-cols-2">
					<TextField
						label="Email"
						name="email"
						type="email"
						autocomplete="email"
						size="lg"
						required
						value={v?.email ?? data.prefill.email}
						error={errors.email}
						hint="We send your order confirmation and invoice here."
					/>
					<TextField
						label="Mobile number"
						name="phone"
						type="tel"
						autocomplete="tel-national"
						inputmode="tel"
						size="lg"
						required
						bind:value={addr.phone}
						error={errors.phone}
						hint="For delivery updates."
					/>
				</div>
			</section>

			<section class="rounded-2xl border border-line bg-surface p-5 shadow-sm sm:p-6">
				<h2 class="font-semibold text-ink">Delivery address</h2>
				{#if data.addresses.length}
					<fieldset class="mt-4">
						<legend class="sr-only">Saved addresses</legend>
						<div class="grid gap-2 sm:grid-cols-2">
							{#each data.addresses as a (a.id)}
								<label
									class="interactive flex cursor-pointer gap-3 rounded-xl border p-3 text-sm {chosen ===
									a.id
										? 'border-brand bg-brand-soft/40'
										: 'border-line hover:border-line-2'}"
								>
									<input
										type="radio"
										name="savedAddress"
										value={a.id}
										checked={chosen === a.id}
										onchange={() => useAddress(a.id)}
										class="mt-0.5"
									/>
									<span class="min-w-0">
										<span class="block font-medium text-ink">{a.name}</span>
										<span class="block truncate text-ink-mute">
											{a.line1}, {a.city}
											{a.pincode}
										</span>
									</span>
								</label>
							{/each}
							<label
								class="interactive flex cursor-pointer items-center gap-3 rounded-xl border p-3 text-sm {chosen ===
								''
									? 'border-brand bg-brand-soft/40'
									: 'border-line hover:border-line-2'}"
							>
								<input
									type="radio"
									name="savedAddress"
									value=""
									checked={chosen === ''}
									onchange={() => useAddress('')}
								/>
								<span class="font-medium text-ink">A different address</span>
							</label>
						</div>
					</fieldset>
				{/if}
				<div class="mt-4 grid gap-4 sm:grid-cols-2">
					<div class="sm:col-span-2">
						<TextField
							label="Full name"
							name="name"
							autocomplete="name"
							size="lg"
							required
							bind:value={addr.name}
							error={errors.name}
						/>
					</div>
					<div class="sm:col-span-2">
						<TextField
							label="House number and street"
							name="line1"
							autocomplete="address-line1"
							size="lg"
							required
							bind:value={addr.line1}
							error={errors.line1}
						/>
					</div>
					<div class="sm:col-span-2">
						<TextField
							label="Area, landmark (optional)"
							name="line2"
							autocomplete="address-line2"
							size="lg"
							bind:value={addr.line2}
						/>
					</div>
					<TextField
						label="City or town"
						name="city"
						autocomplete="address-level2"
						size="lg"
						required
						bind:value={addr.city}
						error={errors.city}
					/>
					<TextField
						label="PIN code"
						name="pincode"
						autocomplete="postal-code"
						inputmode="numeric"
						maxlength={6}
						size="lg"
						required
						bind:value={addr.pincode}
						error={errors.pincode}
					/>
					<div class="sm:col-span-2">
						<SelectField
							label="State"
							name="stateCode"
							size="lg"
							required
							placeholder="Choose a state"
							options={data.states}
							bind:value={stateCode}
							error={errors.stateCode}
						/>
					</div>
				</div>
				{#if data.customer}
					<label class="mt-4 flex items-center gap-2 text-sm text-ink-soft">
						<input type="checkbox" name="saveAddress" checked class="rounded border-line-2" />
						Save this address to my account
					</label>
				{/if}
				<details class="group mt-5" open={!!v?.gstin}>
					<summary class="cursor-pointer text-sm font-medium text-ink-soft hover:text-ink">
						Buying for a business? Add your GSTIN
					</summary>
					<div class="mt-3 max-w-sm">
						<TextField
							label="GSTIN (optional)"
							name="gstin"
							size="lg"
							maxlength={15}
							class="uppercase"
							value={v?.gstin ?? ''}
							error={errors.gstin}
							hint="Printed on your tax invoice so you can claim input tax credit."
						/>
					</div>
				</details>
			</section>

			{#if form && 'error' in form && form.error}
				<Alert tone="danger">{form.error}</Alert>
			{/if}
			{#if form && 'confirmError' in form && form.confirmError}
				<Alert tone="danger">{form.confirmError}</Alert>
			{/if}
			{#if notice}<Alert tone="warning">{notice}</Alert>{/if}

			{#if data.canPay}
				<Button type="submit" size="lg" block icon="lock" loading={submitting || paying}>
					Pay {formatINR(totals.totalPaise)}
				</Button>
				<p class="text-center text-xs text-ink-mute">
					You pay {data.store.name} directly through Razorpay: UPI, cards, netbanking and wallets.
				</p>
			{:else}
				<Alert tone="info">
					This store is not taking payments right now. Please check back soon.
				</Alert>
			{/if}
		</form>

		<aside
			class="h-fit rounded-2xl border border-line bg-surface p-5 shadow-sm lg:sticky lg:top-24"
		>
			<h2 class="mb-4 font-semibold text-ink">Your order</h2>
			<ul class="mb-4 space-y-3">
				{#each data.lines as line, i (line.variantId)}
					<li class="flex gap-3">
						<div class="relative size-14 shrink-0 rounded-xl bg-surface-2">
							{#if line.image}
								<span class="absolute inset-0 overflow-hidden rounded-xl">
									<Photo src={line.image} />
								</span>
							{/if}
							<span
								class="absolute -top-1 -right-1 grid h-5 min-w-5 place-items-center rounded-full bg-ink px-1 text-[11px] font-semibold text-white tabular-nums"
							>
								{line.quantity}
							</span>
						</div>
						<div class="min-w-0 flex-1 text-sm">
							<p class="truncate font-medium text-ink">{line.name}</p>
							{#if line.variantLabel}<p class="truncate text-xs text-ink-mute">
									{line.variantLabel}
								</p>{/if}
						</div>
						<p class="text-sm text-ink tabular-nums">
							{formatINR(
								(totals.lines[i]?.totalPaise ?? 0) + (totals.lines[i]?.discountPaise ?? 0)
							)}
						</p>
					</li>
				{/each}
			</ul>
			<div class="mb-4 border-t border-line pt-4">
				<CouponBox
					couponCode={data.couponCode}
					offer={pricing.offer}
					codeNote={data.codeNote}
					savingPaise={totals.discountPaise + totals.shippingWaivedPaise}
					error={form && 'couponError' in form ? form.couponError : null}
				/>
			</div>
			<div class="border-t border-line pt-4">
				<OrderTotals
					{totals}
					discountLabel={pricing.offer?.name ?? null}
					gstRegistered={data.settings.gstRegistered}
					pricesIncludeGst={data.settings.pricesIncludeGst}
					addressKnown={!!stateCode}
				/>
			</div>
			<a href="/cart" class="mt-4 block text-center text-sm text-ink-mute hover:text-ink">
				Edit cart
			</a>
		</aside>
	</div>

	<!-- Filled by Razorpay's success handler, then posted for the server to verify. -->
	<form method="POST" action="?/confirm" bind:this={confirmForm} hidden>
		<input type="hidden" name="orderId" value={confirmFields.orderId} />
		<input type="hidden" name="razorpay_order_id" value={confirmFields.order} />
		<input type="hidden" name="razorpay_payment_id" value={confirmFields.payment} />
		<input type="hidden" name="razorpay_signature" value={confirmFields.signature} />
	</form>
</div>
