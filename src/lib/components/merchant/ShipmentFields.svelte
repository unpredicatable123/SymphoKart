<script lang="ts">
	import TextField from '$lib/components/TextField.svelte';
	import { COURIERS } from '$lib/commerce/couriers';

	/** Courier, AWB and tracking link, for shipping an order or a replacement. */
	let {
		values = {},
		errors = {}
	}: {
		values?: { courier?: string | null; awb?: string | null; trackingUrl?: string | null };
		errors?: Partial<Record<'courier' | 'awb' | 'trackingUrl', string>>;
	} = $props();
	const uid = $props.id();
</script>

<div class="space-y-3">
	<TextField
		label="Courier"
		name="courier"
		value={values.courier ?? ''}
		list="couriers-{uid}"
		required
		maxlength={60}
		autocomplete="off"
		error={errors.courier}
	/>
	<datalist id="couriers-{uid}">
		{#each COURIERS as c (c)}<option value={c}></option>{/each}
	</datalist>
	<TextField
		label="AWB / tracking number"
		name="awb"
		value={values.awb ?? ''}
		maxlength={40}
		autocomplete="off"
		class="font-mono"
		hint="Optional for your own delivery."
		error={errors.awb}
	/>
	<TextField
		label="Tracking link"
		name="trackingUrl"
		type="url"
		value={values.trackingUrl ?? ''}
		placeholder="https://"
		hint="Paste the link from the courier. The customer gets it by email."
		error={errors.trackingUrl}
	/>
</div>
