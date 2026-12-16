<script lang="ts">
	import { untrack } from 'svelte';
	import { enhance } from '$app/forms';
	import Alert from '$lib/components/Alert.svelte';
	import Badge from '$lib/components/Badge.svelte';
	import Button from '$lib/components/Button.svelte';
	import Icon from '$lib/components/Icon.svelte';
	import TextField from '$lib/components/TextField.svelte';
	import SiteShell from '$lib/components/site/SiteShell.svelte';
	import { slugify } from '$lib/tenant/host';
	import { formatINR, formatRupees } from '$lib/format';
	import { durationLabel, monthlyPaise, percentText, planSaving, priceBreakdown } from '$lib/plans';
	import { COUNTRIES, DEFAULT_COUNTRY, findCountry } from '$lib/phone';
	import { SUPPORT_EMAIL } from '$lib/site';

	let { data, form } = $props();

	// Start from the last submission (no-JS fallback); after that the fields own their values.
	const initial = untrack(() => form?.values);
	let storeName = $state(initial?.storeName ?? '');
	let slug = $state(initial?.slug ?? '');
	// Follow the store name until the address is edited by hand.
	let slugTouched = $state(!!initial?.slug);
	let plan = $state(untrack(() => initial?.plan ?? data.chosen ?? data.plans[0]?.id ?? ''));
	let country = $state(initial?.ownerCountry ?? DEFAULT_COUNTRY);
	const dial = $derived(findCountry(country)?.dial ?? '91');
	let submitting = $state(false);

	$effect(() => {
		if (!slugTouched) slug = slugify(storeName);
	});

	// Live check, a moment after typing stops: is the name or address taken?
	type Taken = { name: string | null; slug: string | null };
	let taken = $state<Taken>({ name: null, slug: null });
	let checked = $state('');
	$effect(() => {
		const name = storeName.trim();
		const s = slug.trim();
		if (name.length < 2 && !s) {
			taken = { name: null, slug: null };
			return;
		}
		const ctrl = new AbortController();
		const timer = setTimeout(async () => {
			try {
				const res = await fetch(`/signup/check?${new URLSearchParams({ name, slug: s })}`, {
					signal: ctrl.signal
				});
				if (!res.ok) return;
				taken = await res.json();
				checked = s;
			} catch {
				// Offline or superseded: the server checks again on submit.
			}
		}, 350);
		return () => {
			clearTimeout(timer);
			ctrl.abort();
		};
	});
	const nameError = $derived(
		taken.name ?? (storeName.trim() === form?.values?.storeName ? form?.errors?.storeName : null)
	);
	const slugError = $derived(
		taken.slug ?? (slug === form?.values?.slug ? form?.errors?.slug : null)
	);
	const free = $derived(slug.length >= 3 && checked === slug.trim() && !slugError);

	const chosen = $derived(data.plans.find((p) => p.id === plan));
	const price = $derived(chosen ? priceBreakdown(chosen) : null);

	const next = [
		{ icon: 'qr_code_2', text: 'Pay by UPI on the next page. We email you the same request.' },
		{ icon: 'mark_email_read', text: 'We confirm the payment and email your setup link.' },
		{ icon: 'storefront', text: 'Add products, connect Razorpay, pick a theme and publish.' }
	];
</script>

<svelte:head>
	<title>Start your store · SymphoKart</title>
	<meta
		name="description"
		content="Choose your store's name and address, pick a plan and open your own online store. One subscription, no commission on sales."
	/>
</svelte:head>

<SiteShell>
	<div class="mx-auto max-w-6xl px-5 pt-10 pb-20 sm:px-8 sm:pt-14">
		<h1
			class="text-[clamp(2rem,4.6vw,3rem)] leading-[1.05] font-semibold tracking-[-0.035em] text-ink"
		>
			Start your store
		</h1>
		<p class="mt-3 max-w-xl text-base leading-relaxed text-ink-mute">
			Tell us what to call it and how to reach you.
		</p>

		{#if !data.open}
			<div class="card mt-10 max-w-xl p-6">
				<h2 class="section-title">Signup is not open yet</h2>
				<p class="mt-2 text-sm leading-relaxed text-ink-mute">
					Write to <a class="link-underline text-ink" href="mailto:{SUPPORT_EMAIL}">
						{SUPPORT_EMAIL}
					</a> with your business name, and we will set your store up with you.
				</p>
			</div>
		{:else}
			<form
				method="POST"
				class="mt-10 grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_21rem] lg:gap-12"
				use:enhance={() => {
					submitting = true;
					return async ({ update }) => {
						await update({ reset: false });
						submitting = false;
					};
				}}
			>
				<div class="min-w-0 space-y-10">
					{#if form && 'message' in form && form.message}<Alert tone="danger">
							{form.message}
						</Alert>{/if}

					<section>
						<h2 class="section-title">Your store</h2>
						<div class="mt-4 grid gap-4">
							<TextField
								label="Store name"
								name="storeName"
								bind:value={storeName}
								placeholder="Priya’s Kitchen"
								autocomplete="organization"
								required
								maxlength={80}
								error={nameError}
							/>
							<TextField
								label="Store address"
								name="slug"
								bind:value={slug}
								oninput={() => (slugTouched = true)}
								placeholder="priyas-kitchen"
								autocomplete="off"
								autocapitalize="none"
								spellcheck={false}
								required
								maxlength={30}
								class="font-mono"
								hint={free
									? `✓ ${slug}.${data.rootDomain} is free`
									: 'Lowercase letters, numbers and hyphens. You can connect your own domain later.'}
								error={slugError}
							>
								{#snippet suffix()}<span class="font-mono">.{data.rootDomain}</span>{/snippet}
							</TextField>
						</div>
					</section>

					<section>
						<h2 class="section-title">You</h2>
						<p class="section-sub">
							You become the store’s owner. The setup link goes to this email.
						</p>
						<div class="mt-4 grid gap-4 sm:grid-cols-2">
							<div class="sm:col-span-2">
								<TextField
									label="Full name"
									name="ownerName"
									value={form?.values?.ownerName ?? ''}
									autocomplete="name"
									required
									maxlength={120}
									error={form?.errors?.ownerName}
								/>
							</div>
							<TextField
								label="Email"
								name="ownerEmail"
								type="email"
								value={form?.values?.ownerEmail ?? ''}
								autocomplete="email"
								required
								error={form?.errors?.ownerEmail}
							/>
							<TextField
								label="Mobile number"
								name="ownerPhone"
								type="tel"
								inputmode="tel"
								value={form?.values?.ownerPhone ?? ''}
								autocomplete="tel-national"
								placeholder={country === 'IN' ? '98765 43210' : 'Without the country code'}
								required
								error={form?.errors?.ownerPhone}
							>
								{#snippet prefix()}
									<!-- The visible code; the transparent select on top opens the country list. -->
									<span class="relative -mx-3 flex h-full items-center gap-1 px-3 text-ink-soft">
										<span class="font-mono text-[11px] text-ink-mute">{country}</span>
										+{dial}
										<Icon name="expand_more" size={16} />
										<select
											name="ownerCountry"
											bind:value={country}
											aria-label="Country of the mobile number"
											class="absolute inset-0 cursor-pointer opacity-0"
										>
											{#each COUNTRIES as c (c.code)}
												<option value={c.code}>{c.name} (+{c.dial})</option>
											{/each}
										</select>
									</span>
								{/snippet}
							</TextField>
						</div>
						<!-- Hidden from people and screen readers; bots fill it in. -->
						<div class="absolute -left-[9999px]" aria-hidden="true">
							<label>
								Website <input name="website" type="text" tabindex="-1" autocomplete="off" />
							</label>
						</div>
					</section>

					<fieldset>
						<legend class="section-title">Plan</legend>
						<p class="section-sub">
							Every plan has every feature. Your plan starts when we confirm the payment.
						</p>
						<div class="mt-4 grid gap-3 sm:grid-cols-2">
							{#each data.plans as p (p.id)}
								{@const saving = planSaving(p, data.plans)}
								<label
									class="interactive flex cursor-pointer items-start gap-3 rounded-2xl border border-line-2 bg-surface p-4 hover:border-ink-faint has-[:checked]:border-brand has-[:checked]:bg-brand-soft/40 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand/40"
								>
									<input
										type="radio"
										name="plan"
										value={p.id}
										bind:group={plan}
										required
										class="mt-1 text-brand focus:ring-brand"
									/>
									<span class="min-w-0 flex-1">
										<span class="flex flex-wrap items-center gap-2">
											<span class="text-sm font-semibold text-ink">{p.name}</span>
											{#if p.discountBp > 0}
												<Badge tone="success" dot={false}>{percentText(p.discountBp)}% off</Badge>
											{:else if saving.percent > 0}
												<Badge tone="success" dot={false}>Save {saving.percent}%</Badge>
											{/if}
										</span>
										<span class="mt-1 block text-lg font-semibold text-ink tabular-nums">
											{formatRupees(priceBreakdown(p).pricePaise)}
											{#if p.discountBp > 0}
												<s class="ml-1 text-sm font-normal text-ink-mute">
													{formatRupees(p.pricePaise)}
												</s>
											{/if}
										</span>
										<span class="block text-xs text-ink-mute tabular-nums">
											{p.months > 1
												? `${formatRupees(monthlyPaise(p))} a month`
												: 'Renew each month'}
											+ GST
										</span>
									</span>
								</label>
							{/each}
						</div>
						{#if form?.errors?.plan}
							<p class="mt-2 text-xs text-danger-strong">{form.errors.plan}</p>
						{/if}
					</fieldset>
				</div>

				<aside class="card overflow-hidden lg:sticky lg:top-24">
					<div class="p-5 sm:p-6">
						<h2 class="truncate text-base font-semibold text-ink">
							{storeName.trim() || 'Your store'}
						</h2>
						<p class="truncate font-mono text-xs text-ink-mute">
							{slug || 'yourname'}.{data.rootDomain}
						</p>
						{#if chosen && price}
							<dl class="mt-5 space-y-2 text-ui tabular-nums">
								<div class="flex justify-between gap-4">
									<dt class="text-ink-mute">{durationLabel(chosen.months)}</dt>
									<dd class="text-ink">{formatINR(price.listPaise)}</dd>
								</div>
								{#if price.discountPaise}
									<div class="flex justify-between gap-4">
										<dt class="text-ink-mute">Discount ({percentText(chosen.discountBp)}%)</dt>
										<dd class="text-brand-ink">- {formatINR(price.discountPaise)}</dd>
									</div>
								{/if}
								<div class="flex justify-between gap-4">
									<dt class="text-ink-mute">GST ({percentText(price.gstRateBp)}%)</dt>
									<dd class="text-ink">{formatINR(price.gstPaise)}</dd>
								</div>
								<div
									class="flex justify-between gap-4 border-t border-line pt-3 text-base font-semibold text-ink"
								>
									<dt>To pay</dt>
									<dd>{formatINR(price.totalPaise)}</dd>
								</div>
							</dl>
						{/if}
						<Button
							type="submit"
							size="lg"
							block
							class="mt-5"
							loading={submitting}
							trailingIcon="arrow_forward"
							disabled={!!taken.name || !!taken.slug}
						>
							Continue to payment
						</Button>
					</div>
					<ol class="space-y-3 border-t border-line bg-surface-2 p-5 text-ui text-ink-soft sm:px-6">
						{#each next as n (n.icon)}
							<li class="flex gap-3">
								<Icon name={n.icon} size={19} class="mt-px shrink-0 text-brand-strong" />{n.text}
							</li>
						{/each}
					</ol>
				</aside>
			</form>
		{/if}
	</div>
</SiteShell>
