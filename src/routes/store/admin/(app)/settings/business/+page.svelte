<script lang="ts">
	import { enhance } from '$app/forms';
	import Alert from '$lib/components/Alert.svelte';
	import Notify from '$lib/components/Notify.svelte';
	import Button from '$lib/components/Button.svelte';
	import PageHeader from '$lib/components/PageHeader.svelte';
	import BusinessFields from '$lib/components/merchant/BusinessFields.svelte';
	import AddressFields from '$lib/components/merchant/AddressFields.svelte';

	let { data, form } = $props();
	let busy = $state<'' | 'business' | 'address'>('');

	const p = $derived(data.profile);
	const business = $derived(
		form?.business && 'values' in form.business
			? form.business.values
			: {
					legalName: p?.legalName ?? '',
					gstRegistered: p?.gstRegistered ?? false,
					gstin: p?.gstin ?? '',
					pricesIncludeGst: p?.pricesIncludeGst ?? true
				}
	);
	const address = $derived(
		form?.address && 'values' in form.address
			? form.address.values
			: {
					addressLine1: p?.addressLine1 ?? '',
					addressLine2: p?.addressLine2 ?? '',
					city: p?.city ?? '',
					stateCode: p?.stateCode ?? '',
					pincode: p?.pincode ?? '',
					phone: p?.phone ?? '',
					supportEmail: p?.supportEmail ?? data.user.email
				}
	);

	const submit = (which: 'business' | 'address') => () => {
		busy = which;
		return async ({ update }: { update: (o?: { reset?: boolean }) => Promise<void> }) => {
			await update({ reset: false });
			busy = '';
		};
	};
</script>

<svelte:head><title>Business details · {data.store.name}</title></svelte:head>

<div class="mx-auto max-w-4xl space-y-6">
	<PageHeader
		title="Business details"
		description="Your legal name, GST registration and address, as printed on customer invoices."
	/>

	<form method="POST" action="?/business" class="card" use:enhance={submit('business')}>
		<div class="grid gap-6 p-5 sm:p-6 md:grid-cols-[13rem_1fr]">
			<div>
				<h2 class="section-title">Business and GST</h2>
				<p class="section-sub mt-1">Changes apply to invoices from now on.</p>
			</div>
			<div class="flex flex-col gap-4">
				<Notify on={form} message={form?.saved === 'business' && 'Business details saved.'} />
				<BusinessFields
					values={business}
					errors={form?.business && 'errors' in form.business ? form.business.errors : {}}
				/>
			</div>
		</div>
		<div class="flex justify-end border-t border-line bg-surface-2 px-5 py-3 sm:px-6">
			<Button type="submit" loading={busy === 'business'}>Save business details</Button>
		</div>
	</form>

	<form method="POST" action="?/address" class="card" use:enhance={submit('address')}>
		<div class="grid gap-6 p-5 sm:p-6 md:grid-cols-[13rem_1fr]">
			<div>
				<h2 class="section-title">Address and contact</h2>
				<p class="section-sub mt-1">Your registered place of business.</p>
			</div>
			<div class="flex flex-col gap-4">
				<Notify on={form} message={form?.saved === 'address' && 'Address saved.'} />
				{#if form?.address && 'message' in form.address}
					<Alert tone="warning">{form.address.message}</Alert>
				{/if}
				<AddressFields
					values={address}
					errors={form?.address && 'errors' in form.address ? form.address.errors : {}}
					gstStateCode={p?.gstin ? p.gstin.slice(0, 2) : null}
				/>
			</div>
		</div>
		<div class="flex justify-end border-t border-line bg-surface-2 px-5 py-3 sm:px-6">
			<Button type="submit" loading={busy === 'address'} disabled={!p}>Save address</Button>
		</div>
	</form>
</div>
