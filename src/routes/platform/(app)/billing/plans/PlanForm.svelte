<script lang="ts">
	import { enhance } from '$app/forms';
	import TextField from '$lib/components/TextField.svelte';
	import Button from '$lib/components/Button.svelte';
	import { formatINR } from '$lib/format';
	import { durationLabel, MAX_PLAN_MONTHS, priceBreakdown } from '$lib/plans';

	type Values = { name: string; months: string; price: string };

	/** Add or edit one plan, with the GST and total worked out as you type. */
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
		initial: Values;
		errors?: Partial<Record<keyof Values, string>>;
		submitLabel: string;
		oncancel: () => void;
		ondone: () => void;
	} = $props();

	// The form owns its values once open; `initial` only seeds them.
	const seed = (() => initial)();
	let name = $state(seed.name);
	let months = $state(seed.months);
	let price = $state(seed.price);
	let saving = $state(false);
	let nameTouched = $state(!!seed.name);

	const paise = $derived(Math.round(Number(price.replace(/[,\s₹]/g, '')) * 100));
	const preview = $derived(paise > 0 ? priceBreakdown({ pricePaise: paise }) : null);
	const monthsN = $derived(Number(months));
	const validMonths = $derived(
		Number.isInteger(monthsN) && monthsN >= 1 && monthsN <= MAX_PLAN_MONTHS
	);

	// Suggest a name from the length until it is typed by hand.
	$effect(() => {
		if (!nameTouched && validMonths) name = durationLabel(monthsN);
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
	<div class="grid gap-3 sm:grid-cols-[9rem_11rem_minmax(0,1fr)]">
		<TextField
			label="Length"
			name="months"
			type="number"
			inputmode="numeric"
			min="1"
			max={MAX_PLAN_MONTHS}
			step="1"
			required
			bind:value={months}
			error={errors.months}
		>
			{#snippet suffix()}months{/snippet}
		</TextField>
		<TextField
			label="Price before GST"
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
			label="Plan name"
			name="name"
			required
			maxlength={40}
			bind:value={name}
			oninput={() => (nameTouched = true)}
			hint="Shown on the payment email and page."
			error={errors.name}
		/>
	</div>
	<div class="flex flex-wrap items-center justify-between gap-3">
		<p class="text-xs text-ink-mute tabular-nums">
			{#if preview}
				{formatINR(preview.pricePaise)} + GST {formatINR(preview.gstPaise)} =
				<strong class="font-semibold text-ink">{formatINR(preview.totalPaise)}</strong>
				{#if validMonths && monthsN > 1}
					· {formatINR(Math.round(paise / monthsN / 100) * 100)} a month
				{/if}
			{:else}
				Enter a price to see the GST and total.
			{/if}
		</p>
		<div class="flex gap-2">
			<Button size="sm" variant="secondary" onclick={oncancel}>Cancel</Button>
			<Button type="submit" size="sm" icon="check" loading={saving}>{submitLabel}</Button>
		</div>
	</div>
</form>
