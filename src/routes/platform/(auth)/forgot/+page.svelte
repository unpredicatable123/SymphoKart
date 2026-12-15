<script lang="ts">
	import { enhance } from '$app/forms';
	import AuthShell from '$lib/components/AuthShell.svelte';
	import TextField from '$lib/components/TextField.svelte';
	import Button from '$lib/components/Button.svelte';
	import Alert from '$lib/components/Alert.svelte';

	let { form } = $props();
	let submitting = $state(false);
</script>

<svelte:head><title>Forgot password · Sympho Admin</title></svelte:head>

<AuthShell
	eyebrow="Sympho Admin"
	title="Forgot your password?"
	subtitle="Enter your work email. If it has a Sympho Admin account, we will send a link to choose a new password."
	logoSubtitle="Sympho Admin"
>
	{#if form?.sent}
		<Alert tone="success">
			If <strong>{form.email}</strong> has an account, a reset link is on its way. It works once and expires
			in 30 minutes.
		</Alert>
		{#if form.devMailbox}
			<p class="mt-3 text-xs text-ink-mute">
				Local dev without RESEND_API_KEY: the email is saved in <code>.mail/</code> instead of sent.
			</p>
		{/if}
		<Button href="/login" size="lg" block variant="secondary" class="mt-6">Back to sign in</Button>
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
			{#if form?.error}
				<Alert tone="danger">{form.error}</Alert>
			{/if}
			<TextField
				label="Work email"
				name="email"
				type="email"
				autocomplete="username"
				size="lg"
				required
				value={form?.email ?? ''}
			/>
			<Button type="submit" size="lg" block loading={submitting} class="mt-2">
				Send reset link
			</Button>
		</form>
		<p class="mt-5 text-center text-ui">
			<a href="/login" class="font-medium text-ink-mute hover:text-ink">Back to sign in</a>
		</p>
	{/if}
</AuthShell>
