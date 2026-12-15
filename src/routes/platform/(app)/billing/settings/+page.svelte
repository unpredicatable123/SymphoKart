<script lang="ts">
	import { enhance } from '$app/forms';
	import PageHeader from '$lib/components/PageHeader.svelte';
	import TextField from '$lib/components/TextField.svelte';
	import Button from '$lib/components/Button.svelte';
	import Alert from '$lib/components/Alert.svelte';
	import Icon from '$lib/components/Icon.svelte';
	import { formatDateTime } from '$lib/format';
	import { STATES, stateName } from '$lib/tenant/gst';

	let { data, form } = $props();

	let saving = $state(false);

	/** What the form shows: the rejected submission, else what is saved. */
	const v = $derived((form && 'values' in form && form.values) || data.settings);
	const errors = $derived<Record<string, string | undefined>>(
		(form && 'errors' in form && form.errors) || {}
	);

	// The live invoice header preview follows the fields as they are typed.
	let legalName = $state('');
	let gstin = $state('');
	let address = $state('');
	let city = $state('');
	let pincode = $state('');
	let stateCode = $state('');
	let sacCode = $state('');
	let upiId = $state('');
	let upiName = $state('');
	$effect.pre(() => {
		({ legalName, gstin, address, city, pincode, stateCode, sacCode, upiId, upiName } = v);
	});

	const qrUpi = $derived(upiId || data.envUpiId || data.demoUpiId);
	const qrSource = $derived(
		upiId ? null : data.envUpiId ? 'the server environment' : 'the demo ID (local only)'
	);
	const saved = $derived(
		data.settings.updatedAt && new Date(data.settings.updatedAt).getTime() > 0
	);

	// Saved details show read-only until "Edit"; a first visit opens the form.
	let editing = $state(false);
	$effect.pre(() => {
		if (!saved || (form && 'errors' in form)) editing = true;
	});

	function cancel() {
		({ legalName, gstin, address, city, pincode, stateCode, sacCode, upiId, upiName } =
			data.settings);
		editing = false;
	}

	const fullAddress = $derived(
		[data.settings.address, [data.settings.city, data.settings.pincode].filter(Boolean).join(' – ')]
			.filter(Boolean)
			.join('\n')
	);
</script>

<svelte:head><title>Billing settings · Sympho Admin</title></svelte:head>

<div class="mx-auto max-w-6xl space-y-8">
	<PageHeader
		title="Billing settings"
		description="SymphoKart’s own business details. They appear on every invoice to merchants, and the UPI ID is what the payment QR code pays."
	>
		{#snippet actions()}
			{#if !editing}
				<Button icon="edit" onclick={() => (editing = true)}>Edit</Button>
			{/if}
		{/snippet}
	</PageHeader>

	{#if form && 'saved' in form}
		<Alert tone="success">Billing settings saved.</Alert>
	{:else if data.missing.length}
		<Alert tone="warning">
			Invoices still need: {data.missing.join(', ')}.
		</Alert>
	{/if}

	<form
		method="POST"
		class="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]"
		use:enhance={() => {
			saving = true;
			return async ({ result, update }) => {
				await update({ reset: false });
				saving = false;
				if (result.type === 'success') editing = false;
			};
		}}
	>
		{#if !editing}
			<div class="card divide-y divide-line">
				{#snippet row(label: string, value: string, mono = false)}
					<div class="grid gap-1 px-5 py-3.5 sm:grid-cols-[12rem_1fr] sm:px-6">
						<dt class="text-ui text-ink-mute">{label}</dt>
						<dd
							class="text-ui whitespace-pre-line {value
								? 'text-ink'
								: 'text-danger-strong'} {mono && value ? 'font-mono' : ''}"
						>
							{value || 'Not set'}
						</dd>
					</div>
				{/snippet}
				<dl class="divide-y divide-line">
					{@render row('Legal name', data.settings.legalName)}
					{@render row('GSTIN', data.settings.gstin, true)}
					{@render row('SAC code', data.settings.sacCode, true)}
					{@render row('Address', fullAddress)}
					{@render row(
						'State',
						data.settings.stateCode
							? `${stateName(data.settings.stateCode)} (${data.settings.stateCode})`
							: ''
					)}
					{@render row('UPI ID', data.settings.upiId, true)}
					{@render row('Payee name', data.settings.upiName || data.settings.legalName)}
				</dl>
				<p class="bg-surface-2 px-5 py-3.5 text-xs text-ink-mute sm:px-6">
					Last saved {formatDateTime(data.settings.updatedAt)}. Changes apply to new invoices and
					payment emails only.
				</p>
			</div>
		{:else}
			<div class="card divide-y divide-line">
				<section class="grid gap-6 p-5 sm:p-6 md:grid-cols-[12rem_1fr]">
					<div>
						<h2 class="section-title">Business</h2>
						<p class="section-sub mt-1">Exactly as on SymphoKart’s GST registration.</p>
					</div>
					<div class="flex flex-col gap-4">
						<TextField
							label="Legal name"
							name="legalName"
							required
							maxlength={120}
							placeholder="SymphoZen Technologies Private Limited"
							bind:value={legalName}
							error={errors.legalName}
						/>
						<TextField
							label="GSTIN"
							name="gstin"
							maxlength={15}
							placeholder="29ABCDE1234F1Z5"
							class="font-mono uppercase"
							autocomplete="off"
							bind:value={gstin}
							hint="15 characters. Its first two digits must match the state below."
							error={errors.gstin}
						/>
						<TextField
							label="SAC code"
							name="sacCode"
							inputmode="numeric"
							maxlength={6}
							placeholder="998315"
							class="font-mono"
							bind:value={sacCode}
							hint="The service code printed on invoices. Confirm the right one with your CA."
							error={errors.sacCode}
						/>
					</div>
				</section>

				<section class="grid gap-6 p-5 sm:p-6 md:grid-cols-[12rem_1fr]">
					<div>
						<h2 class="section-title">Registered address</h2>
						<p class="section-sub mt-1">
							The state decides the GST split: CGST + SGST for merchants in the same state, IGST for
							others.
						</p>
					</div>
					<div class="flex flex-col gap-4">
						<div class="flex flex-col gap-1.5">
							<label for="address" class="text-ui font-medium text-ink-soft">Address</label>
							<textarea
								id="address"
								name="address"
								rows="3"
								maxlength="300"
								bind:value={address}
								placeholder="Building, street, area"
								aria-invalid={errors.address ? 'true' : undefined}
								class="rounded-xl border bg-surface px-2.5 py-2 text-ui text-ink focus:border-brand focus:ring-0 focus:outline-none {errors.address
									? 'border-danger'
									: 'border-line-2'}"></textarea>
							{#if errors.address}
								<p class="text-xs text-danger-strong">{errors.address}</p>
							{/if}
						</div>
						<div class="grid gap-4 sm:grid-cols-2">
							<TextField
								label="City"
								name="city"
								maxlength={60}
								bind:value={city}
								error={errors.city}
							/>
							<TextField
								label="PIN code"
								name="pincode"
								inputmode="numeric"
								maxlength={6}
								placeholder="560001"
								class="font-mono"
								bind:value={pincode}
								error={errors.pincode}
							/>
						</div>
						<div class="flex flex-col gap-1.5">
							<label for="stateCode" class="text-ui font-medium text-ink-soft">State</label>
							<select
								id="stateCode"
								name="stateCode"
								bind:value={stateCode}
								aria-invalid={errors.stateCode ? 'true' : undefined}
								class="h-9 rounded-xl border bg-surface px-2.5 text-ui text-ink focus:border-brand focus:ring-0 focus:outline-none {errors.stateCode
									? 'border-danger'
									: 'border-line-2'}"
							>
								<option value="">Choose a state</option>
								{#each STATES as s (s.code)}
									<option value={s.code}>{s.name} ({s.code})</option>
								{/each}
							</select>
							{#if errors.stateCode}
								<p class="text-xs text-danger-strong">{errors.stateCode}</p>
							{/if}
						</div>
					</div>
				</section>

				<section class="grid gap-6 p-5 sm:p-6 md:grid-cols-[12rem_1fr]">
					<div>
						<h2 class="section-title">UPI payments</h2>
						<p class="section-sub mt-1">
							Merchants pay their subscription to this UPI ID by scanning the QR code.
						</p>
					</div>
					<div class="flex flex-col gap-4">
						<TextField
							label="UPI ID"
							name="upiId"
							placeholder="symphokart@okhdfcbank"
							autocomplete="off"
							class="font-mono"
							bind:value={upiId}
							hint={!qrUpi
								? 'Required: without it no payment email can be sent.'
								: qrSource
									? `Empty: the QR uses ${qrSource}, ${qrUpi}.`
									: 'Check it by paying ₹1 to it from your phone before saving.'}
							error={errors.upiId}
						/>
						<TextField
							label="Payee name"
							name="upiName"
							maxlength={50}
							placeholder={legalName || 'SymphoKart'}
							bind:value={upiName}
							hint="Shown in the merchant’s UPI app. Empty uses the legal name."
							error={errors.upiName}
						/>
					</div>
				</section>

				<div
					class="flex flex-wrap items-center justify-between gap-3 bg-surface-2 px-5 py-3.5 sm:px-6"
				>
					<p class="text-xs text-ink-mute">
						{#if saved}
							Last saved {formatDateTime(data.settings.updatedAt)}.
						{:else}
							Not saved yet.
						{/if}
						Changes apply to new invoices and payment emails only.
					</p>
					<div class="flex gap-2">
						{#if saved}
							<Button variant="secondary" onclick={cancel}>Cancel</Button>
						{/if}
						<Button type="submit" icon="check" loading={saving}>Save settings</Button>
					</div>
				</div>
			</div>
		{/if}

		<!-- How the details will read at the top of an invoice. -->
		<aside class="space-y-3 lg:sticky lg:top-6 lg:self-start" aria-label="Invoice preview">
			<h2
				class="flex items-center gap-1.5 text-xs font-semibold tracking-[0.05em] text-ink-mute uppercase"
			>
				<Icon name="receipt_long" size={16} /> On the invoice
			</h2>
			<div
				class="rounded-2xl border border-line bg-paper p-5 text-[12.5px] leading-relaxed text-ink"
			>
				<p class="text-xs font-semibold tracking-[0.08em] text-ink-mute uppercase">Tax invoice</p>
				<p class="mt-2 text-ui font-semibold">{legalName || 'Legal name'}</p>
				<p class="whitespace-pre-line text-ink-soft">{address || 'Address'}</p>
				<p class="text-ink-soft">
					{city || 'City'}{pincode ? ` – ${pincode}` : ''}{stateCode
						? `, ${stateName(stateCode)}`
						: ''}
				</p>
				<dl class="mt-3 space-y-0.5 border-t border-line pt-3">
					<div class="flex justify-between gap-3">
						<dt class="text-ink-mute">GSTIN</dt>
						<dd class="font-mono">{gstin || '—'}</dd>
					</div>
					<div class="flex justify-between gap-3">
						<dt class="text-ink-mute">State code</dt>
						<dd class="font-mono">{stateCode || '—'}</dd>
					</div>
					<div class="flex justify-between gap-3">
						<dt class="text-ink-mute">SAC</dt>
						<dd class="font-mono">{sacCode || '—'}</dd>
					</div>
				</dl>
			</div>
			<div class="rounded-2xl border border-line bg-surface p-4 text-xs text-ink-mute">
				<p class="flex items-center gap-1.5 font-semibold text-ink">
					<Icon name="qr_code_2" size={16} /> Payment QR pays
				</p>
				<p class="mt-1 font-mono text-ink">{qrUpi ?? 'No UPI ID set'}</p>
				<p>Payee: {upiName || legalName || 'SymphoKart'}</p>
			</div>
		</aside>
	</form>
</div>
