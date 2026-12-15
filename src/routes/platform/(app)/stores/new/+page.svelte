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
	import { PLANS, planSaving, priceBreakdown } from '$lib/plans';

	let { data, form } = $props();

	// Start from the last submission (no-JS fallback); after that the fields own their values.
	const initial = untrack(() => form?.values);
	let storeName = $state(initial?.storeName ?? '');
	let slug = $state(initial?.slug ?? '');
	// Follow the store name until the subdomain is edited by hand.
	let slugTouched = $state(!!initial?.slug);
	let plan = $state(initial?.plan ?? '');
	let submitting = $state(false);

	$effect(() => {
		if (!slugTouched) slug = slugify(storeName);
	});
</script>

<svelte:head><title>Onboard merchant · Sympho Admin</title></svelte:head>

<div class="mx-auto max-w-3xl space-y-8">
	<PageHeader
		title="Onboard merchant"
		description="Create the store and choose a plan. The owner gets a payment email first; their setup invite follows once the payment is confirmed."
	/>

	{#if !data.upiReady}
		<Alert tone="warning">
			<code>SYMPHOKART_UPI_ID</code> is not set on the server, so payment emails cannot be sent. Add SymphoKart's
			UPI ID to the environment and restart the server.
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
					error={form?.errors?.storeName}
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
					hint="Lowercase letters, numbers and hyphens. 3–30 characters."
					error={form?.errors?.slug}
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
					placeholder="98765 43210"
					required
					error={form?.errors?.ownerPhone}
				>
					{#snippet prefix()}+91{/snippet}
				</TextField>
			</div>
		</section>

		<section class="grid gap-6 p-5 sm:p-6 md:grid-cols-[14rem_1fr]">
			<div>
				<h2 class="section-title">Subscription</h2>
				<p class="section-sub mt-1">
					GST at 18% is added to the price. The plan starts the day the payment is confirmed.
				</p>
			</div>
			<fieldset class="flex flex-col gap-2">
				<legend class="sr-only">Subscription plan</legend>
				<div class="grid gap-3 sm:grid-cols-2">
					{#each PLANS as p (p.months)}
						{@const price = priceBreakdown(p)}
						{@const saving = planSaving(p)}
						<label
							class="interactive flex cursor-pointer items-start gap-3 rounded-2xl border border-line-2 bg-surface p-4 hover:border-ink-faint has-[:checked]:border-brand has-[:checked]:bg-brand-soft/40"
						>
							<input
								type="radio"
								name="plan"
								value={p.months}
								bind:group={plan}
								required
								class="mt-1 accent-brand"
							/>
							<span class="min-w-0 flex-1">
								<span class="flex flex-wrap items-center gap-2">
									<span class="text-ui font-semibold text-ink">{p.label}</span>
									{#if saving.percent > 0}
										<Badge tone="success" dot={false}>Save {saving.percent}%</Badge>
									{/if}
								</span>
								<span class="mt-1 block text-ui text-ink-soft tabular-nums">
									{formatINR(p.pricePaise)} + GST {formatINR(price.gstPaise)}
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
				<Button type="submit" icon="send" loading={submitting}>
					Create store and request payment
				</Button>
			</div>
		</div>
	</form>
</div>
