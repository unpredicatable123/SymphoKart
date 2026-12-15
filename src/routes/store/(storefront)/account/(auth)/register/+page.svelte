<script lang="ts">
	import { enhance } from '$app/forms';
	import { page } from '$app/state';
	import Button from '$lib/components/Button.svelte';
	import TextField from '$lib/components/TextField.svelte';
	import AccountCard from '$lib/components/storefront/AccountCard.svelte';

	let { data, form } = $props();
	let submitting = $state(false);
	const next = $derived(page.url.searchParams.get('next'));
	const e = $derived<Record<string, string | undefined>>(form?.errors ?? {});
</script>

<svelte:head><title>Create an account · {data.store.name}</title></svelte:head>

<AccountCard
	title="Create an account"
	subtitle="Your account is for {data.store
		.name} only. It keeps your orders and invoices in one place."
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
		<TextField
			label="Name"
			name="name"
			autocomplete="name"
			size="lg"
			required
			value={form?.values?.name ?? ''}
			error={e.name}
		/>
		<TextField
			label="Email"
			name="email"
			type="email"
			autocomplete="email"
			size="lg"
			required
			value={form?.values?.email ?? ''}
			error={e.email}
		/>
		<TextField
			label="Mobile number (optional)"
			name="phone"
			type="tel"
			autocomplete="tel-national"
			size="lg"
			value={form?.values?.phone ?? ''}
			error={e.phone}
		/>
		<TextField
			label="Password"
			name="password"
			type="password"
			autocomplete="new-password"
			size="lg"
			required
			minlength={10}
			error={e.password}
			hint="At least 10 characters."
		/>
		<Button type="submit" size="lg" block loading={submitting}>Create account</Button>
		<p class="text-center text-sm text-ink-mute">
			Already have one? <a
				href={next ? `/account/login?next=${encodeURIComponent(next)}` : '/account/login'}
				class="font-medium text-brand-strong hover:underline"
			>
				Sign in
			</a>
		</p>
	</form>
</AccountCard>
