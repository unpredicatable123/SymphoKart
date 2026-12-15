<script lang="ts">
	import { enhance } from '$app/forms';
	import AuthShell from '$lib/components/AuthShell.svelte';
	import TextField from '$lib/components/TextField.svelte';
	import Button from '$lib/components/Button.svelte';
	import Alert from '$lib/components/Alert.svelte';

	let { form } = $props();
	let submitting = $state(false);
	let useBackup = $state(false);
</script>

<svelte:head><title>Two-step login · Sympho Admin</title></svelte:head>

<AuthShell
	eyebrow="Sympho Admin"
	title="Enter your code"
	subtitle={useBackup
		? 'Type one of the backup codes you saved when you turned on two-step login. Each works once.'
		: 'Open your authenticator app and type the 6-digit code for SymphoKart Admin.'}
	logoSubtitle="Sympho Admin"
>
	{#if form && 'restart' in form && form.restart}
		<Alert tone="danger">{form.error}</Alert>
		<Button href="/login" size="lg" block variant="secondary" class="mt-6">Back to sign in</Button>
	{:else}
		<form
			method="POST"
			class="flex flex-col gap-4"
			use:enhance={() => {
				submitting = true;
				return async ({ update }) => {
					await update();
					submitting = false;
				};
			}}
		>
			{#if form?.error}
				<Alert tone="danger">{form.error}</Alert>
			{/if}
			{#key useBackup}
				<TextField
					label={useBackup ? 'Backup code' : '6-digit code'}
					name="code"
					size="lg"
					required
					autocomplete="one-time-code"
					inputmode={useBackup ? 'text' : 'numeric'}
					maxlength={useBackup ? 14 : 7}
					placeholder={useBackup ? 'abcd-efgh-jk' : '123 456'}
					class="font-mono tracking-[0.18em]"
					autofocus
				/>
			{/key}
			<Button type="submit" size="lg" block loading={submitting} class="mt-2">Verify</Button>
		</form>
		<p class="mt-5 flex justify-between gap-4 text-ui">
			<button
				type="button"
				class="link-underline font-medium text-brand-strong"
				onclick={() => (useBackup = !useBackup)}
			>
				{useBackup ? 'Use the app code' : 'Use a backup code'}
			</button>
			<a href="/login" class="font-medium text-ink-mute hover:text-ink">Start again</a>
		</p>
	{/if}
</AuthShell>
