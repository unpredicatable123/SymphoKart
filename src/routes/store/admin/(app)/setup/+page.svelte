<script lang="ts">
	import { enhance } from '$app/forms';
	import Button from '$lib/components/Button.svelte';
	import Icon from '$lib/components/Icon.svelte';
	import BusinessFields from '$lib/components/merchant/BusinessFields.svelte';
	import AddressFields from '$lib/components/merchant/AddressFields.svelte';

	let { data, form } = $props();
	let submitting = $state(false);

	const p = $derived(data.profile);
	const business = $derived(
		form?.business?.values ?? {
			legalName: p?.legalName ?? '',
			gstRegistered: p?.gstRegistered ?? false,
			gstin: p?.gstin ?? '',
			pricesIncludeGst: p?.pricesIncludeGst ?? true
		}
	);
	const address = $derived(
		form?.address?.values ?? {
			addressLine1: p?.addressLine1 ?? '',
			addressLine2: p?.addressLine2 ?? '',
			city: p?.city ?? '',
			stateCode: p?.stateCode ?? '',
			pincode: p?.pincode ?? '',
			phone: p?.phone ?? '',
			supportEmail: p?.supportEmail ?? data.user.email
		}
	);

	const steps = [
		{ n: 1, title: 'Business and GST' },
		{ n: 2, title: 'Address and contact' }
	];

	const submit = () => {
		submitting = true;
		return async ({ update }: { update: (o?: { reset?: boolean }) => Promise<void> }) => {
			await update({ reset: false });
			submitting = false;
		};
	};
</script>

<svelte:head><title>Set up your store · {data.store.name}</title></svelte:head>

<div class="mx-auto max-w-2xl space-y-6">
	<header>
		<p class="eyebrow">Business details · Part {data.step} of 2</p>
		<h1 class="mt-1 text-2xl font-semibold tracking-tight text-ink">
			{data.step === 1 ? 'Tell us about your business' : 'Where is your business?'}
		</h1>
		<p class="mt-1 text-sm text-ink-mute">
			{data.step === 1
				? 'This goes on the GST invoices your customers receive.'
				: 'Your registered address and how customers can reach you.'}
		</p>
	</header>

	<ol class="flex items-center gap-3" aria-label="Setup steps">
		{#each steps as s, i (s.n)}
			{@const done = s.n < data.step}
			{@const current = s.n === data.step}
			<li class="flex items-center gap-2" aria-current={current ? 'step' : undefined}>
				<span
					class="grid size-6 place-items-center rounded-full text-meta font-semibold {done
						? 'bg-brand text-white'
						: current
							? 'bg-brand-soft text-brand-ink ring-1 ring-brand/40'
							: 'bg-surface-2 text-ink-mute'}"
				>
					{#if done}<Icon name="check" size={14} />{:else}{s.n}{/if}
				</span>
				<span class="text-ui {current ? 'font-semibold text-ink' : 'text-ink-mute'}">
					{s.title}
				</span>
			</li>
			{#if i < steps.length - 1}<li aria-hidden="true" class="h-px w-8 bg-line-2"></li>{/if}
		{/each}
	</ol>

	{#if data.step === 1}
		<form method="POST" action="?/business" class="card" use:enhance={submit}>
			<div class="p-5 sm:p-6">
				<BusinessFields values={business} errors={form?.business?.errors} />
			</div>
			<div
				class="flex items-center justify-between gap-3 border-t border-line bg-surface-2 px-5 py-3.5 sm:px-6"
			>
				<Button href="/admin" variant="ghost">Do this later</Button>
				<Button type="submit" trailingIcon="arrow_forward" loading={submitting}>
					Save and continue
				</Button>
			</div>
		</form>
	{:else}
		<form method="POST" action="?/address" class="card" use:enhance={submit}>
			<div class="p-5 sm:p-6">
				<AddressFields
					values={address}
					errors={form?.address?.errors}
					gstStateCode={p?.gstin ? p.gstin.slice(0, 2) : null}
				/>
			</div>
			<div
				class="flex items-center justify-between gap-3 border-t border-line bg-surface-2 px-5 py-3.5 sm:px-6"
			>
				<Button href="/admin/setup" variant="ghost" icon="arrow_back">Back</Button>
				<Button type="submit" trailingIcon="arrow_forward" loading={submitting}>
					Save and continue
				</Button>
			</div>
		</form>
	{/if}
</div>
