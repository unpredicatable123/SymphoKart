<script lang="ts">
	import { enhance } from '$app/forms';
	import AuthShell from '$lib/components/AuthShell.svelte';
	import TextField from '$lib/components/TextField.svelte';
	import Button from '$lib/components/Button.svelte';
	import Alert from '$lib/components/Alert.svelte';

	let { data, form } = $props();
	let submitting = $state(false);
</script>

<svelte:head>
	<title>{data.email ? 'Choose a new password' : 'Link expired'} · Sympho Admin</title>
	<meta name="robots" content="noindex" />
</svelte:head>

{#if data.email}
	<AuthShell
		eyebrow="Sympho Admin"
		title="Choose a new password"
		subtitle="This signs you out on every device. Use at least 10 characters."
		logoSubtitle="Sympho Admin"
	>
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
			<TextField
				label="Account"
				name="username"
				autocomplete="username"
				size="lg"
				value={data.email}
				readonly
			/>
			<TextField
				label="New password"
				name="password"
				type="password"
				autocomplete="new-password"
				size="lg"
				required
				minlength={10}
				error={form?.errors?.password}
			/>
			<TextField
				label="Repeat new password"
				name="confirm"
				type="password"
				autocomplete="new-password"
				size="lg"
				required
				error={form?.errors?.confirm}
			/>
			<Button type="submit" size="lg" block loading={submitting} class="mt-2">
				Save new password
			</Button>
		</form>
	</AuthShell>
{:else}
	<AuthShell
		eyebrow="Sympho Admin"
		title="This link no longer works"
		subtitle="Reset links work once and expire after 30 minutes. Only the newest link you asked for works."
		logoSubtitle="Sympho Admin"
	>
		<Button href="/forgot" size="lg" block>Send a new link</Button>
		<p class="mt-5 text-center text-ui">
			<a href="/login" class="font-medium text-ink-mute hover:text-ink">Back to sign in</a>
		</p>
	</AuthShell>
{/if}
