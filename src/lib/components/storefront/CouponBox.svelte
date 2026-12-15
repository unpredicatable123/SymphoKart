<script lang="ts">
	import { enhance } from '$app/forms';
	import Icon from '$lib/components/Icon.svelte';
	import { formatINR } from '$lib/format';

	/** Enter or remove a coupon code; shows the offer in use and why a code is not. */
	let {
		couponCode,
		offer,
		codeNote,
		savingPaise,
		error = null
	}: {
		couponCode: string | null;
		offer: { name: string; code: string | null } | null;
		codeNote: string | null;
		savingPaise: number;
		error?: string | null;
	} = $props();

	let busy = $state(false);
	const done = () => {
		busy = true;
		return async ({ update }: { update: (o?: { reset?: boolean }) => Promise<void> }) => {
			await update({ reset: true });
			busy = false;
		};
	};
</script>

<div class="space-y-2">
	{#if offer && savingPaise > 0}
		<p
			class="flex items-start gap-2 rounded-xl bg-brand-soft px-3 py-2 text-sm text-brand-ink"
			role="status"
		>
			<Icon name="sell" size={18} class="mt-0.5 shrink-0" />
			<span>
				<span class="font-semibold">{offer.name}</span>
				{#if offer.code}<span class="font-mono text-xs">({offer.code})</span>{/if}
				saves you {formatINR(savingPaise)}.
			</span>
		</p>
	{/if}

	{#if couponCode}
		<div class="flex items-center justify-between gap-2 rounded-xl border border-line px-3 py-2">
			<span class="min-w-0">
				<span class="font-mono text-sm font-semibold text-ink">{couponCode}</span>
				{#if codeNote}<span class="block text-xs text-warn-ink">{codeNote}</span>{/if}
			</span>
			<form method="POST" action="?/removeCoupon" use:enhance={done}>
				<button
					type="submit"
					class="text-xs font-medium text-ink-mute hover:text-danger-strong"
					disabled={busy}
				>
					Remove
				</button>
			</form>
		</div>
	{:else}
		<form method="POST" action="?/coupon" use:enhance={done} class="flex gap-2">
			<label class="sr-only" for="coupon-code">Coupon code</label>
			<input
				id="coupon-code"
				name="code"
				placeholder="Coupon code"
				autocomplete="off"
				autocapitalize="characters"
				spellcheck="false"
				maxlength={24}
				class="h-10 min-w-0 flex-1 rounded-xl border-line-2 bg-surface px-3 text-sm uppercase placeholder:normal-case focus:border-brand focus:ring-0"
			/>
			<button
				type="submit"
				disabled={busy}
				class="interactive h-10 rounded-xl border border-line-2 px-4 text-sm font-semibold text-ink hover:border-ink-faint disabled:opacity-50"
			>
				Apply
			</button>
		</form>
		{#if error}<p class="text-xs font-medium text-danger-strong" role="alert">{error}</p>{/if}
	{/if}
</div>
