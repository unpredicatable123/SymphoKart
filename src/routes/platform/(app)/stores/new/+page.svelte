<script lang="ts">
	import { untrack } from 'svelte';
	import { enhance } from '$app/forms';
	import PageHeader from '$lib/components/PageHeader.svelte';
	import TextField from '$lib/components/TextField.svelte';
	import Button from '$lib/components/Button.svelte';
	import Icon from '$lib/components/Icon.svelte';
	import { slugify } from '$lib/tenant/host';

	let { data, form } = $props();

	// Start from the last submission (no-JS fallback); after that the fields own their values.
	const initial = untrack(() => form?.values);
	let storeName = $state(initial?.storeName ?? '');
	let slug = $state(initial?.slug ?? '');
	// Follow the store name until the subdomain is edited by hand.
	let slugTouched = $state(!!initial?.slug);
	let submitting = $state(false);

	$effect(() => {
		if (!slugTouched) slug = slugify(storeName);
	});
</script>

<svelte:head><title>Onboard merchant · Sympho Admin</title></svelte:head>

<div class="mx-auto max-w-3xl space-y-8">
	<PageHeader
		title="Onboard merchant"
		description="Create the store and its address, then email the owner an invite to set their password."
	/>

	<form
		method="POST"
		class="card divide-y divide-line"
		use:enhance={() => {
			submitting = true;
			return async ({ update }) => {
				await update({ reset: false });
				submitting = false;
			};
		}}
	>
		<section class="grid gap-6 p-5 sm:p-6 md:grid-cols-[14rem_1fr]">
			<div>
				<h2 class="section-title">Store</h2>
				<p class="section-sub mt-1">
					The address cannot be changed later without moving the store.
				</p>
			</div>
			<div class="flex flex-col gap-4">
				<TextField
					label="Store name"
					name="storeName"
					bind:value={storeName}
					placeholder="Priya’s Kitchen"
					required
					maxlength={80}
					error={form?.errors?.storeName}
				/>
				<TextField
					label="Store address"
					name="slug"
					bind:value={slug}
					oninput={() => (slugTouched = true)}
					placeholder="priyas-kitchen"
					autocomplete="off"
					autocapitalize="none"
					spellcheck={false}
					required
					maxlength={30}
					class="font-mono"
					hint="Lowercase letters, numbers and hyphens. 3–30 characters."
					error={form?.errors?.slug}
				>
					{#snippet suffix()}<span class="font-mono">.{data.rootDomain}</span>{/snippet}
				</TextField>
			</div>
		</section>

		<section class="grid gap-6 p-5 sm:p-6 md:grid-cols-[14rem_1fr]">
			<div>
				<h2 class="section-title">Owner</h2>
				<p class="section-sub mt-1">They receive the invite and become the store’s first admin.</p>
			</div>
			<div class="flex flex-col gap-4">
				<TextField
					label="Full name"
					name="ownerName"
					value={form?.values?.ownerName ?? ''}
					autocomplete="off"
					required
					error={form?.errors?.ownerName}
				/>
				<TextField
					label="Email"
					name="ownerEmail"
					type="email"
					value={form?.values?.ownerEmail ?? ''}
					autocomplete="off"
					required
					error={form?.errors?.ownerEmail}
				/>
			</div>
		</section>

		<div class="flex flex-wrap items-center justify-between gap-3 bg-surface-2 px-5 py-3.5 sm:px-6">
			<p class="flex items-center gap-1.5 text-xs text-ink-mute">
				<Icon name="schedule" size={16} />
				The invite link expires in 7 days and can be re-sent.
			</p>
			<div class="flex gap-2">
				<Button href="/stores" variant="secondary">Cancel</Button>
				<Button type="submit" icon="send" loading={submitting}>Create store and send invite</Button>
			</div>
		</div>
	</form>
</div>
