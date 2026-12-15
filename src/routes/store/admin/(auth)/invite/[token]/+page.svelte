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
	<title>Set up your account · {data.store.name}</title>
	<meta name="robots" content="noindex" />
</svelte:head>

{#if data.invite}
	<AuthShell
		eyebrow={data.store.name}
		title="Set up your account"
		subtitle="Choose a password. You will use it with your email to sign in to this store."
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
				value={data.invite.email}
				readonly
			/>
			<TextField
				label="Your name"
				name="name"
				autocomplete="name"
				size="lg"
				required
				value={form?.name ?? data.invite.name}
				error={form?.errors?.name}
			/>
			<TextField
				label="Password"
				name="password"
				type="password"
				autocomplete="new-password"
				size="lg"
				required
				minlength={10}
				hint="At least 10 characters."
				error={form?.errors?.password}
			/>
			<TextField
				label="Confirm password"
				name="confirm"
				type="password"
				autocomplete="new-password"
				size="lg"
				required
				error={form?.errors?.confirm}
			/>
			<Button type="submit" size="lg" block loading={submitting} class="mt-2">
				Open my store admin
			</Button>
		</form>

		{#snippet aside()}
			<div class="card p-5">
				<div class="flex items-center gap-2 text-ui font-semibold text-ink">
					<Icon name="checklist" size={18} class="text-brand-strong" />
					What happens next
				</div>
				<p class="mt-2 text-ui leading-relaxed text-ink-mute">
					{#if data.invite?.owner}
						You will add your business and GST details, your products and your Razorpay account,
						then publish your store.
					{:else}
						You join the {data.store.name} team. The store owner chose your role, which decides the sections
						you can open.
					{/if}
				</p>
			</div>
		{/snippet}
	</AuthShell>
{:else}
	<AuthShell
		eyebrow={data.store.name}
		title="This link has expired"
		subtitle="Invite links work once and last 7 days. If you have already set your password, sign in. Otherwise ask the store owner, or the SymphoKart team if you own the store, for a new invite."
		logoSubtitle="Store admin"
	>
		<Button href="/admin/login" size="lg" block>Go to sign in</Button>
	</AuthShell>
{/if}
