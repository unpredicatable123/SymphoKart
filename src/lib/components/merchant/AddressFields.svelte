<script lang="ts">
	import TextField from '$lib/components/TextField.svelte';
	import SelectField from '$lib/components/SelectField.svelte';
	import { STATES, stateName } from '$lib/tenant/gst';

	type Field =
		'addressLine1' | 'addressLine2' | 'city' | 'stateCode' | 'pincode' | 'phone' | 'supportEmail';

	/** Registered business address and customer contact. */
	let {
		values,
		errors = {},
		gstStateCode = null
	}: {
		values: Record<Field, string>;
		errors?: Partial<Record<Field, string>>;
		/** State code from the saved GSTIN: the address must be in that state. */
		gstStateCode?: string | null;
	} = $props();

	const stateOptions = STATES.map((s) => ({ value: s.code, label: s.name }));
	// svelte-ignore state_referenced_locally
	let stateCode = $state(values.stateCode || gstStateCode || '');
</script>

<div class="flex flex-col gap-4">
	<TextField
		label="Building and street"
		name="addressLine1"
		value={values.addressLine1}
		required
		maxlength={120}
		autocomplete="address-line1"
		error={errors.addressLine1}
	/>
	<TextField
		label="Area or landmark (optional)"
		name="addressLine2"
		value={values.addressLine2}
		maxlength={120}
		autocomplete="address-line2"
		error={errors.addressLine2}
	/>
	<div class="grid gap-4 sm:grid-cols-[1fr_1fr_9rem]">
		<TextField
			label="City"
			name="city"
			value={values.city}
			required
			maxlength={60}
			autocomplete="address-level2"
			error={errors.city}
		/>
		<SelectField
			label="State"
			name="stateCode"
			bind:value={stateCode}
			options={stateOptions}
			placeholder="Choose a state"
			required
			autocomplete="address-level1"
			hint={gstStateCode ? `Your GSTIN is registered in ${stateName(gstStateCode)}.` : undefined}
			error={errors.stateCode}
		/>
		<TextField
			label="PIN code"
			name="pincode"
			value={values.pincode}
			required
			inputmode="numeric"
			maxlength={6}
			autocomplete="postal-code"
			class="tabular-nums"
			error={errors.pincode}
		/>
	</div>
	<div class="grid gap-4 sm:grid-cols-2">
		<TextField
			label="Phone"
			name="phone"
			type="tel"
			value={values.phone}
			required
			autocomplete="tel-national"
			hint="10-digit mobile number. Shown to customers for support."
			error={errors.phone}
		>
			{#snippet prefix()}+91{/snippet}
		</TextField>
		<TextField
			label="Support email"
			name="supportEmail"
			type="email"
			value={values.supportEmail}
			required
			autocomplete="email"
			hint="Where customers can reach you."
			error={errors.supportEmail}
		/>
	</div>
</div>
