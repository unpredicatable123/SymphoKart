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

<svelte:head>
	<title>Sign in · {data.store.name}</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<AuthShell
	eyebrow={data.store.name}
	title="Sign in to your store"
	subtitle="Manage your products, orders and payments."
	logoSubtitle="Store admin"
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
		{/if}
		<TextField
			label="Email"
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
		<p class="text-center text-xs text-ink-mute">
			New here? Use the invite link in your welcome email to set your password.
		</p>
	</form>

	{#snippet aside()}
		<div class="card p-5">
			<div class="flex items-center gap-2 text-ui font-semibold text-ink">
				<Icon name="account_balance" size={18} class="text-brand-strong" />
				Your store, your money
			</div>
			<p class="mt-2 text-ui leading-relaxed text-ink-mute">
				Customer payments go straight to your own payment gateway account. SymphoKart never holds
				them.
			</p>
		</div>
	{/snippet}
</AuthShell>
