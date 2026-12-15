<script lang="ts">
	import { enhance } from '$app/forms';
	import Alert from '$lib/components/Alert.svelte';
	import Button from '$lib/components/Button.svelte';
	import TextField from '$lib/components/TextField.svelte';
	import AccountCard from '$lib/components/storefront/AccountCard.svelte';

	let { data, form } = $props();
	let submitting = $state(false);
</script>

<svelte:head><title>Reset your password · {data.store.name}</title></svelte:head>

<AccountCard
	title="Reset your password"
	subtitle="Enter your email and we will send you a link to choose a new password."
>
	{#if form?.sent}
		<Alert tone="success">
			If {form.email} has an account here, a reset link is on its way. It works for one hour.
		</Alert>
		<a
			href="/account/login"
			class="mt-4 block text-center text-sm font-medium text-brand-strong hover:underline"
		>
			Back to sign in
		</a>
	{:else}
		<form
			method="POST"
			class="flex flex-col gap-4"
			use:enhance={() => {
				submitting = true;
				return async ({ update }) => {
					await update({ reset: false });
					submitting = false;
				};
			}}
		>
			{#if form?.error}<Alert tone="danger">{form.error}</Alert>{/if}
			<TextField
				label="Email"
				name="email"
				type="email"
				autocomplete="email"
				size="lg"
				required
				value={form?.email ?? ''}
			/>
			<Button type="submit" size="lg" block loading={submitting}>Send reset link</Button>
			<a href="/account/login" class="text-center text-sm text-ink-mute hover:text-ink">
				Back to sign in
			</a>
		</form>
	{/if}
</AccountCard>
