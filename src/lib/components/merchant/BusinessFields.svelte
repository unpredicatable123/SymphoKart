<script lang="ts">
	import TextField from '$lib/components/TextField.svelte';
	import Icon from '$lib/components/Icon.svelte';
	import { gstinProblem, normaliseGstin, stateName } from '$lib/tenant/gst';

	/** Legal name, GST registration and price display. Posted as plain form fields. */
	let {
		values,
		errors = {}
	}: {
		values: { legalName: string; gstRegistered: boolean; gstin: string; pricesIncludeGst: boolean };
		errors?: Partial<Record<'legalName' | 'gstin', string>>;
	} = $props();

	// The form owns these after the first render.
	// svelte-ignore state_referenced_locally
	let registered = $state(values.gstRegistered ? 'yes' : 'no');
	// svelte-ignore state_referenced_locally
	let gstin = $state(values.gstin);

	const normalised = $derived(normaliseGstin(gstin));
	// Check as they type, once all 15 characters are in.
	const liveProblem = $derived(normalised.length === 15 ? gstinProblem(normalised) : null);
	const liveState = $derived(
		normalised.length === 15 && !liveProblem ? stateName(normalised.slice(0, 2)) : ''
	);
</script>

<div class="flex flex-col gap-5">
	<TextField
		label="Legal business name"
		name="legalName"
		value={values.legalName}
		required
		maxlength={120}
		autocomplete="organization"
		hint="As on your PAN or GST certificate. It is printed on your tax invoices."
		error={errors.legalName}
	/>

	<fieldset class="flex flex-col gap-2">
		<legend class="mb-1.5 text-ui font-medium text-ink-soft">Are you registered for GST?</legend>
		<div class="grid gap-2 sm:grid-cols-2">
			{#each [['yes', 'Yes, I have a GSTIN', 'Invoices show your GSTIN and the GST breakup.'], ['no', 'Not registered', 'Below the GST threshold or exempt. You can add a GSTIN later.']] as [val, title, sub] (val)}
				<label
					class="interactive flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 {registered ===
					val
						? 'border-brand/60 bg-brand-soft/40'
						: 'border-line-2 hover:bg-surface-2'}"
				>
					<input
						type="radio"
						name="gstRegistered"
						value={val}
						bind:group={registered}
						class="mt-0.5 accent-brand"
					/>
					<span>
						<span class="block text-ui font-semibold text-ink">{title}</span>
						<span class="block text-xs text-ink-mute">{sub}</span>
					</span>
				</label>
			{/each}
		</div>
	</fieldset>

	{#if registered === 'yes'}
		<div>
			<TextField
				label="GSTIN"
				name="gstin"
				bind:value={gstin}
				required
				maxlength={18}
				autocomplete="off"
				autocapitalize="characters"
				spellcheck={false}
				placeholder="29ABCDE1234F1Z5"
				class="font-mono uppercase"
				hint="15 characters, from your GST registration certificate."
				error={errors.gstin ?? liveProblem}
			/>
			{#if liveState}
				<p class="mt-1.5 flex items-center gap-1 text-xs text-brand-ink">
					<Icon name="check_circle" size={15} /> Valid GSTIN, registered in {liveState}.
				</p>
			{/if}
		</div>
	{/if}

	<fieldset class="flex flex-col gap-2">
		<legend class="mb-1.5 text-ui font-medium text-ink-soft">Your prices</legend>
		<label class="flex items-start gap-2.5 text-ui text-ink-soft">
			<input
				type="radio"
				name="pricesIncludeGst"
				value="yes"
				checked={values.pricesIncludeGst}
				class="mt-0.5 accent-brand"
			/>
			<span>
				<span class="font-semibold text-ink">Include GST</span>: what customers see is what they
				pay. Usual for retail.
			</span>
		</label>
		<label class="flex items-start gap-2.5 text-ui text-ink-soft">
			<input
				type="radio"
				name="pricesIncludeGst"
				value="no"
				checked={!values.pricesIncludeGst}
				class="mt-0.5 accent-brand"
			/>
			<span>
				<span class="font-semibold text-ink">Exclude GST</span>: GST is added at checkout. Usual for
				B2B.
			</span>
		</label>
	</fieldset>
</div>
