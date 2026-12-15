<script lang="ts">
	import { enhance } from '$app/forms';
	import { page } from '$app/state';
	import Alert from '$lib/components/Alert.svelte';
	import Button from '$lib/components/Button.svelte';
	import TextField from '$lib/components/TextField.svelte';
	import AccountCard from '$lib/components/storefront/AccountCard.svelte';

	let { data, form } = $props();
	let submitting = $state(false);
	const next = $derived(page.url.searchParams.get('next'));
	const withNext = (path: string) => (next ? `${path}?next=${encodeURIComponent(next)}` : path);
</script>

<svelte:head><title>Sign in · {data.store.name}</title></svelte:head>

<AccountCard title="Sign in" subtitle="See your orders and check out faster at {data.store.name}.">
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
		{#if data.reset}<Alert tone="success">
				Your password is changed. Sign in with the new one.
			</Alert>{/if}
		{#if form?.error}<Alert tone="danger">{form.error}</Alert>{/if}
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
		<a
			href="/account/forgot"
			class="-mt-1 self-end text-xs font-medium text-brand-strong hover:underline"
		>
			Forgot password?
		</a>
		<Button type="submit" size="lg" block loading={submitting}>Sign in</Button>
		<p class="text-center text-sm text-ink-mute">
			New here? <a
				href={withNext('/account/register')}
				class="font-medium text-brand-strong hover:underline"
			>
				Create an account
			</a>
		</p>
	</form>
</AccountCard>
