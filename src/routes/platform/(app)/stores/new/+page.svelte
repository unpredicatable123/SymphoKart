<script lang="ts">
	import { untrack } from 'svelte';
	import { enhance } from '$app/forms';
	import PageHeader from '$lib/components/PageHeader.svelte';
	import TextField from '$lib/components/TextField.svelte';
	import Button from '$lib/components/Button.svelte';
	import Icon from '$lib/components/Icon.svelte';
	import Alert from '$lib/components/Alert.svelte';
	import Badge from '$lib/components/Badge.svelte';
	import { slugify } from '$lib/tenant/host';
	import { formatINR } from '$lib/format';
	import { durationLabel, planSaving, priceBreakdown } from '$lib/plans';
	import { COUNTRIES, DEFAULT_COUNTRY, findCountry } from '$lib/phone';

	let { data, form } = $props();

	// Start from the last submission (no-JS fallback); after that the fields own their values.
	const initial = untrack(() => form?.values);
	let storeName = $state(initial?.storeName ?? '');
	let slug = $state(initial?.slug ?? '');
	// Follow the store name until the subdomain is edited by hand.
	let slugTouched = $state(!!initial?.slug);
	let plan = $state(initial?.plan ?? '');
	let country = $state(initial?.ownerCountry ?? DEFAULT_COUNTRY);
	const dial = $derived(findCountry(country)?.dial ?? '91');
	let submitting = $state(false);

	$effect(() => {
		if (!slugTouched) slug = slugify(storeName);
	});

	// Live check, a moment after typing stops: is the name or address taken?
	let taken = $state<{ name: string | null; slug: string | null }>({ name: null, slug: null });
	let checking = $state(false);
	$effect(() => {
		const name = storeName.trim();
		const s = slug.trim();
		if (name.length < 2 && !s) {
			taken = { name: null, slug: null };
			return;
		}
		checking = true;
		const ctrl = new AbortController();
		const timer = setTimeout(async () => {
			try {
				const res = await fetch(`/stores/new/check?${new URLSearchParams({ name, slug: s })}`, {
					signal: ctrl.signal
				});
				if (res.ok) taken = await res.json();
			} catch {
				// Offline or superseded: the server checks again on submit.
			} finally {
				if (!ctrl.signal.aborted) checking = false;
			}
		}, 350);
		return () => {
			clearTimeout(timer);
			ctrl.abort();
		};
	});
	// The live answer wins over a stale error from the last submit once the field changes.
	const nameError = $derived(
		taken.name ?? (storeName === initial?.storeName ? form?.errors?.storeName : null)
	);
	const slugError = $derived(taken.slug ?? (slug === initial?.slug ? form?.errors?.slug : null));
	const blocked = $derived(!!taken.name || !!taken.slug);
</script>

<svelte:head><title>Onboard merchant · Sympho Admin</title></svelte:head>

<div class="mx-auto max-w-3xl space-y-8">
	<PageHeader
		title="Onboard merchant"
		description="Create the store and choose a plan. The owner gets a payment email first; their setup invite follows once the payment is confirmed."
	/>

	{#if !data.upiReady}
		<Alert tone="warning">
			SymphoKart’s UPI ID is not set, so payment emails cannot be sent. Add it in
			<a href="/account#billing" class="font-semibold underline">Your account → Billing</a>.
		</Alert>
	{:else if data.upiDemo}
		<Alert tone="info">
			Demo mode: payment QR codes use the made-up UPI ID <code>symphokart.demo@invalid</code>, so
			nobody can actually pay them. Use “Mark as paid” with any 8+ character transaction ID to
			continue. Add the real UPI ID in
			<a href="/account#billing" class="font-semibold underline">Your account → Billing</a> before going
			live.
		</Alert>
	{/if}
	{#if form && 'message' in form && form.message}
		<Alert tone="danger">{form.message}</Alert>
	{/if}

	<form
		method="POST"
		class="card divide-y divide-line"
		use:enhance={() => {
			submitting = true;
			return async ({ update }) => {
				await update({ reset: false });
				submitting = false;
			};
		}}
	>
		<section class="grid gap-6 p-5 sm:p-6 md:grid-cols-[14rem_1fr]">
			<div>
				<h2 class="section-title">Store</h2>
				<p class="section-sub mt-1">
					The address cannot be changed later without moving the store.
				</p>
			</div>
			<div class="flex flex-col gap-4">
				<TextField
					label="Store name"
					name="storeName"
					bind:value={storeName}
					placeholder="Priya’s Kitchen"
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
					hint={!checking && slug.length >= 3 && !slugError
						? `✓ ${slug}.${data.rootDomain} is available`
						: 'Lowercase letters, numbers and hyphens. 3–30 characters.'}
					error={slugError}
				>
					{#snippet suffix()}<span class="font-mono">.{data.rootDomain}</span>{/snippet}
				</TextField>
			</div>
		</section>

		<section class="grid gap-6 p-5 sm:p-6 md:grid-cols-[14rem_1fr]">
			<div>
				<h2 class="section-title">Owner</h2>
				<p class="section-sub mt-1">
					They receive the payment email, then the invite, and become the store’s first admin.
				</p>
			</div>
			<div class="flex flex-col gap-4">
				<TextField
					label="Full name"
					name="ownerName"
					value={form?.values?.ownerName ?? ''}
					autocomplete="off"
					required
					error={form?.errors?.ownerName}
				/>
				<TextField
					label="Email"
					name="ownerEmail"
					type="email"
					value={form?.values?.ownerEmail ?? ''}
					autocomplete="off"
					required
					error={form?.errors?.ownerEmail}
				/>
				<TextField
					label="Mobile number"
					name="ownerPhone"
					type="tel"
					inputmode="tel"
					value={form?.values?.ownerPhone ?? ''}
					autocomplete="off"
					placeholder={country === 'IN' ? '98765 43210' : 'Number without the country code'}
					required
					error={form?.errors?.ownerPhone}
				>
					{#snippet prefix()}
						<!-- The visible code; the transparent select on top opens the full country list. -->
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
		</section>

		<section class="grid gap-6 p-5 sm:p-6 md:grid-cols-[14rem_1fr]">
			<div>
				<h2 class="section-title">Subscription</h2>
				<p class="section-sub mt-1">
					GST is added to the price. The plan starts the day the payment is confirmed.
				</p>
			</div>
			<fieldset class="flex flex-col gap-2">
				<legend class="sr-only">Subscription plan</legend>
				<div class="grid gap-3 sm:grid-cols-2">
					{#each data.plans as p (p.id)}
						{@const price = priceBreakdown(p)}
						{@const saving = planSaving(p, data.plans)}
						<label
							class="interactive flex cursor-pointer items-start gap-3 rounded-2xl border border-line-2 bg-surface p-4 hover:border-ink-faint has-[:checked]:border-brand has-[:checked]:bg-brand-soft/40"
						>
							<input
								type="radio"
								name="plan"
								value={p.id}
								bind:group={plan}
								required
								class="mt-1 accent-brand"
							/>
							<span class="min-w-0 flex-1">
								<span class="flex flex-wrap items-center gap-2">
									<span class="text-ui font-semibold text-ink">{p.name}</span>
									{#if saving.percent > 0}
										<Badge tone="success" dot={false}>Save {saving.percent}%</Badge>
									{/if}
								</span>
								{#if p.name !== durationLabel(p.months)}
									<span class="block text-xs text-ink-mute">{durationLabel(p.months)}</span>
								{/if}
								<span class="mt-1 block text-ui text-ink-soft tabular-nums">
									{formatINR(price.pricePaise)} + GST {formatINR(price.gstPaise)}
								</span>
								<span class="mt-0.5 block text-xs text-ink-mute tabular-nums">
									Total <strong class="font-semibold text-ink">
										{formatINR(price.totalPaise)}
									</strong>
								</span>
							</span>
						</label>
					{/each}
				</div>
				{#if !data.plans.length}
					<p class="text-ui text-ink-mute">
						No plan is on offer. <a href="/billing/plans" class="link-underline text-brand-strong">
							Add one in Plans
						</a>.
					</p>
				{/if}
				{#if form?.errors?.plan}
					<p class="text-xs text-danger-strong">{form.errors.plan}</p>
				{/if}
			</fieldset>
		</section>

		<div class="flex flex-wrap items-center justify-between gap-3 bg-surface-2 px-5 py-3.5 sm:px-6">
			<p class="flex items-center gap-1.5 text-xs text-ink-mute">
				<Icon name="qr_code_2" size={16} />
				The owner is emailed a UPI QR code to pay. Confirm the payment on the store page.
			</p>
			<div class="flex gap-2">
				<Button href="/stores" variant="secondary">Cancel</Button>
				<Button
					type="submit"
					icon="send"
					loading={submitting}
					disabled={blocked}
					title={blocked ? 'Choose a store name and address that are not taken' : undefined}
				>
					Create store and request payment
				</Button>
			</div>
		</div>
	</form>
</div>
