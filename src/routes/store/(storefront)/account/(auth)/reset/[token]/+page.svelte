<script lang="ts">
	import { enhance } from '$app/forms';
	import Alert from '$lib/components/Alert.svelte';
	import Button from '$lib/components/Button.svelte';
	import TextField from '$lib/components/TextField.svelte';
	import AccountCard from '$lib/components/storefront/AccountCard.svelte';

	let { data, form } = $props();
	let submitting = $state(false);
</script>

<svelte:head>
	<title>Choose a new password · {data.store.name}</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<AccountCard title="Choose a new password">
	{#if !data.valid}
		<Alert tone="danger">This link has expired or was already used.</Alert>
		<a
			href="/account/forgot"
			class="mt-4 block text-center text-sm font-medium text-brand-strong hover:underline"
		>
			Send a new link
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
				label="New password"
				name="password"
				type="password"
				autocomplete="new-password"
				size="lg"
				required
				minlength={10}
				hint="At least 10 characters."
			/>
			<TextField
				label="Type it again"
				name="confirm"
				type="password"
				autocomplete="new-password"
				size="lg"
				required
			/>
			<Button type="submit" size="lg" block loading={submitting}>Save new password</Button>
		</form>
	{/if}
</AccountCard>
