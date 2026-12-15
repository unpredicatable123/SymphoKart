<script lang="ts">
	import { enhance } from '$app/forms';
	import AuthShell from '$lib/components/AuthShell.svelte';
	import TextField from '$lib/components/TextField.svelte';
	import Button from '$lib/components/Button.svelte';
	import Alert from '$lib/components/Alert.svelte';
	import Icon from '$lib/components/Icon.svelte';

	let { data, form } = $props();
	let submitting = $state(false);
</script>

<svelte:head><title>Sign in · Sympho Admin</title></svelte:head>

<AuthShell
	eyebrow="Sympho Admin"
	title="Sign in"
	subtitle="For the SymphoKart platform team. Merchants sign in on their own store's address."
	logoSubtitle="Sympho Admin"
>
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
		{:else if data.notice}
			<Alert tone="success">{data.notice}</Alert>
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
		<TextField
			label="Password"
			name="password"
			type="password"
			autocomplete="current-password"
			size="lg"
			required
		/>
		<Button type="submit" size="lg" block loading={submitting} class="mt-2">Sign in</Button>
	</form>
	<p class="mt-5 text-center text-ui">
		<a href="/forgot" class="link-underline font-medium text-brand-strong">Forgot your password?</a>
	</p>

	{#snippet aside()}
		<div class="card p-5">
			<div class="flex items-center gap-2 text-ui font-semibold text-ink">
				<Icon name="shield_person" size={18} class="text-brand-strong" />
				Platform access
			</div>
			<p class="mt-2 text-ui leading-relaxed text-ink-mute">
				Sympho Admin sees every store's status, never its customers or orders. Looking inside a
				store needs the merchant's approval, and every visit is logged.
			</p>
		</div>
	{/snippet}
</AuthShell>
