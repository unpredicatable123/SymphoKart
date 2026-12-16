<script lang="ts">
	import { enhance } from '$app/forms';
	import Alert from '$lib/components/Alert.svelte';
	import Notify from '$lib/components/Notify.svelte';
	import Badge from '$lib/components/Badge.svelte';
	import Button from '$lib/components/Button.svelte';
	import EmptyState from '$lib/components/EmptyState.svelte';
	import SelectField from '$lib/components/SelectField.svelte';
	import TextField from '$lib/components/TextField.svelte';
	import type { AddressValues } from '$lib/commerce/checkout-input';
	import { stateName } from '$lib/tenant/gst';

	let { data, form } = $props();

	const blank: AddressValues = {
		name: '',
		phone: '',
		line1: '',
		line2: '',
		city: '',
		stateCode: '',
		pincode: ''
	};

	/** null: no form open; '': a new address; otherwise the id being edited. */
	// svelte-ignore state_referenced_locally
	let editing = $state<string | null>(form && 'values' in form ? (form.id ?? '') : null);
	// svelte-ignore state_referenced_locally
	let draft = $state<AddressValues>(
		form && 'values' in form ? { ...blank, ...(form.values as AddressValues) } : { ...blank }
	);
	let makeDefault = $state(false);
	let busy = $state(false);

	const errors = $derived<Record<string, string | undefined>>(
		form && 'errors' in form ? (form.errors as Record<string, string>) : {}
	);

	function open(id: string) {
		const a = data.addresses.find((x) => x.id === id);
		draft = a
			? {
					name: a.name,
					phone: a.phone,
					line1: a.line1,
					line2: a.line2,
					city: a.city,
					stateCode: a.stateCode,
					pincode: a.pincode
				}
			: { ...blank, name: data.me.name, phone: data.me.phone ?? '' };
		makeDefault = false;
		editing = id;
	}
</script>

<svelte:head><title>Addresses · {data.store.name}</title></svelte:head>

<div class="space-y-6">
	<Notify on={form} message={form && 'saved' in form ? form.saved : null} />
	{#if form && 'listError' in form}<Alert tone="danger">{form.listError}</Alert>{/if}

	{#if editing !== null}
		<section class="rounded-2xl border border-line bg-surface p-5 shadow-sm sm:p-6">
			<h2 class="font-semibold text-ink">{editing ? 'Edit address' : 'New address'}</h2>
			<form
				method="POST"
				action="?/save"
				class="mt-4 grid gap-4 sm:grid-cols-2"
				use:enhance={() => {
					busy = true;
					return async ({ result, update }) => {
						await update({ reset: false });
						busy = false;
						if (result.type === 'success') editing = null;
					};
				}}
			>
				<input type="hidden" name="id" value={editing} />
				{#if form && 'error' in form && form.error}
					<div class="sm:col-span-2"><Alert tone="danger">{form.error}</Alert></div>
				{/if}
				<TextField
					label="Full name"
					name="name"
					autocomplete="name"
					required
					bind:value={draft.name}
					error={errors.name}
				/>
				<TextField
					label="Mobile number"
					name="phone"
					type="tel"
					autocomplete="tel-national"
					inputmode="tel"
					required
					bind:value={draft.phone}
					error={errors.phone}
				/>
				<div class="sm:col-span-2">
					<TextField
						label="House number and street"
						name="line1"
						autocomplete="address-line1"
						required
						bind:value={draft.line1}
						error={errors.line1}
					/>
				</div>
				<div class="sm:col-span-2">
					<TextField
						label="Area, landmark (optional)"
						name="line2"
						autocomplete="address-line2"
						bind:value={draft.line2}
					/>
				</div>
				<TextField
					label="City or town"
					name="city"
					autocomplete="address-level2"
					required
					bind:value={draft.city}
					error={errors.city}
				/>
				<TextField
					label="PIN code"
					name="pincode"
					autocomplete="postal-code"
					inputmode="numeric"
					maxlength={6}
					required
					bind:value={draft.pincode}
					error={errors.pincode}
				/>
				<div class="sm:col-span-2">
					<SelectField
						label="State"
						name="stateCode"
						required
						placeholder="Choose a state"
						options={data.states}
						bind:value={draft.stateCode}
						error={errors.stateCode}
					/>
				</div>
				{#if !data.addresses.find((a) => a.id === editing)?.isDefault && data.addresses.length}
					<label class="flex items-center gap-2 text-sm text-ink-soft sm:col-span-2">
						<input
							type="checkbox"
							name="isDefault"
							bind:checked={makeDefault}
							class="rounded border-line-2"
						/>
						Use this address by default at checkout
					</label>
				{/if}
				<div class="flex gap-2 sm:col-span-2">
					<Button type="submit" loading={busy}>Save address</Button>
					<Button type="button" variant="ghost" onclick={() => (editing = null)}>Cancel</Button>
				</div>
			</form>
		</section>
	{/if}

	{#if data.addresses.length}
		<ul class="grid gap-4 sm:grid-cols-2">
			{#each data.addresses as a (a.id)}
				<li class="flex flex-col rounded-2xl border border-line bg-surface p-5 shadow-sm">
					<div class="flex items-start justify-between gap-2">
						<p class="font-medium text-ink">{a.name}</p>
						{#if a.isDefault}<Badge tone="success">Default</Badge>{/if}
					</div>
					<p class="mt-1 flex-1 text-sm leading-relaxed text-ink-soft">
						{a.line1}{#if a.line2}, {a.line2}{/if}<br />
						{a.city}, {stateName(a.stateCode)}
						{a.pincode}<br />
						<span class="text-ink-mute">{a.phone}</span>
					</p>
					<div class="mt-4 flex flex-wrap gap-2">
						<Button size="sm" variant="secondary" onclick={() => open(a.id)}>Edit</Button>
						{#if !a.isDefault}
							<form method="POST" action="?/makeDefault" use:enhance>
								<input type="hidden" name="id" value={a.id} />
								<Button type="submit" size="sm" variant="ghost">Make default</Button>
							</form>
						{/if}
						<form
							method="POST"
							action="?/remove"
							use:enhance={({ cancel }) => {
								if (!confirm('Remove this address?')) cancel();
							}}
						>
							<input type="hidden" name="id" value={a.id} />
							<Button type="submit" size="sm" variant="ghost">Remove</Button>
						</form>
					</div>
				</li>
			{/each}
		</ul>
		{#if editing === null}
			{#if data.addresses.length < data.max}
				<Button variant="secondary" icon="add" onclick={() => open('')}>Add an address</Button>
			{:else}
				<p class="text-sm text-ink-mute">
					You have saved {data.max} addresses, the most allowed. Remove one to add another.
				</p>
			{/if}
		{/if}
	{:else if editing === null}
		<EmptyState icon="location_on" title="No saved addresses">
			Save an address to fill in checkout in one tap. Addresses you deliver to are saved for you
			too.
			{#snippet action()}<Button icon="add" onclick={() => open('')}>
					Add an address
				</Button>{/snippet}
		</EmptyState>
	{/if}
</div>
