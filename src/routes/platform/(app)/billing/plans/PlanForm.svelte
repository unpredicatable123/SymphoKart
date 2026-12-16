<script lang="ts">
	import { enhance } from '$app/forms';
	import TextField from '$lib/components/TextField.svelte';
	import SelectField from '$lib/components/SelectField.svelte';
	import Button from '$lib/components/Button.svelte';
	import { formatINR } from '$lib/format';
	import { durationLabel, MAX_PLAN_MONTHS, priceBreakdown } from '$lib/plans';

	type PlanFormValues = {
		name: string;
		length: string;
		unit: string;
		price: string;
		gst: string;
		discount: string;
	};

	/** Add or edit one plan, with the discount, GST and total worked out as you type. */
	let {
		action,
		id,
		initial,
		errors = {},
		submitLabel,
		oncancel,
		ondone
	}: {
		action: '?/create' | '?/update';
		id?: string;
		initial: PlanFormValues;
		errors?: Partial<Record<keyof PlanFormValues, string>>;
		submitLabel: string;
		oncancel: () => void;
		ondone: () => void;
	} = $props();

	// The form owns its values once open; `initial` only seeds them.
	const seed = (() => initial)();
	let name = $state(seed.name);
	let length = $state(seed.length);
	let unit = $state(seed.unit || 'months');
	let price = $state(seed.price);
	let gst = $state(seed.gst);
	let discount = $state(seed.discount);
	let saving = $state(false);
	let nameTouched = $state(!!seed.name);

	const num = (v: string) => Number(v.replace(/[,\s₹%]/g, '') || '0');
	const paise = $derived(Math.round(num(price) * 100));
	const months = $derived(num(length) * (unit === 'years' ? 12 : 1));
	const validMonths = $derived(
		Number.isInteger(months) && months >= 1 && months <= MAX_PLAN_MONTHS
	);
	const preview = $derived(
		paise > 0
			? priceBreakdown({
					pricePaise: paise,
					gstRateBp: Math.round(num(gst) * 100),
					discountBp: Math.round(num(discount) * 100)
				})
			: null
	);

	// Suggest a name from the length until it is typed by hand.
	$effect(() => {
		if (!nameTouched && validMonths) name = durationLabel(months);
	});
</script>

<form
	method="POST"
	{action}
	class="flex flex-col gap-3"
	use:enhance={() => {
		saving = true;
		return async ({ result, update }) => {
			await update({ reset: false });
			saving = false;
			if (result.type === 'success') ondone();
		};
	}}
>
	{#if id}<input type="hidden" name="id" value={id} />{/if}
	<div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_6rem_8rem_9rem_6rem_6rem]">
		<TextField
			label="Plan name"
			name="name"
			required
			maxlength={40}
			bind:value={name}
			oninput={() => (nameTouched = true)}
			error={errors.name}
		/>
		<TextField
			label="Length"
			name="length"
			type="number"
			inputmode="numeric"
			min="1"
			step="1"
			required
			bind:value={length}
			error={errors.length}
		/>
		<SelectField
			label="Unit"
			name="unit"
			bind:value={unit}
			options={[
				{ value: 'months', label: 'Months' },
				{ value: 'years', label: 'Years' }
			]}
		/>
		<TextField
			label="Price"
			name="price"
			inputmode="decimal"
			placeholder="5,000"
			required
			bind:value={price}
			error={errors.price}
		>
			{#snippet prefix()}₹{/snippet}
		</TextField>
		<TextField
			label="Discount"
			name="discount"
			inputmode="decimal"
			placeholder="0"
			bind:value={discount}
			error={errors.discount}
		>
			{#snippet suffix()}%{/snippet}
		</TextField>
		<TextField
			label="GST"
			name="gst"
			inputmode="decimal"
			placeholder="18"
			required
			bind:value={gst}
			error={errors.gst}
		>
			{#snippet suffix()}%{/snippet}
		</TextField>
	</div>
	<div class="flex flex-wrap items-center justify-between gap-3">
		<p class="text-xs text-ink-mute tabular-nums">
			{#if preview}
				{formatINR(preview.listPaise)}
				{#if preview.discountPaise}
					− {formatINR(preview.discountPaise)} = {formatINR(preview.pricePaise)}
				{/if}
				+ GST {formatINR(preview.gstPaise)} =
				<strong class="font-semibold text-ink">{formatINR(preview.totalPaise)}</strong>
			{/if}
		</p>
		<div class="flex gap-2">
			<Button size="sm" variant="secondary" onclick={oncancel}>Cancel</Button>
			<Button type="submit" size="sm" loading={saving}>{submitLabel}</Button>
		</div>
	</div>
</form>
