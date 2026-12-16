<script lang="ts">
	import { enhance } from '$app/forms';
	import Notify from '$lib/components/Notify.svelte';
	import Button from '$lib/components/Button.svelte';
	import EmptyState from '$lib/components/EmptyState.svelte';
	import Icon from '$lib/components/Icon.svelte';
	import PageHeader from '$lib/components/PageHeader.svelte';
	import TextField from '$lib/components/TextField.svelte';

	let { data, form } = $props();
	let editing = $state<string | null>(null);
	let newName = $state('');

	$effect(() => {
		if (form && 'created' in form) newName = '';
		if (form && 'renamed' in form) editing = null;
	});
</script>

<svelte:head><title>Categories · {data.store.name}</title></svelte:head>

<div class="mx-auto max-w-3xl space-y-6">
	<PageHeader
		title="Categories"
		description="Group your products so shoppers can browse them, such as Tea, Spices or Gift boxes."
	/>

	<Notify
		on={form}
		message={form && 'created' in form
			? `${form.created} added.`
			: form && 'renamed' in form
				? 'Category renamed.'
				: form && 'deleted' in form
					? 'Category deleted.'
					: null}
	/>

	<form
		method="POST"
		action="?/create"
		class="card flex flex-wrap items-end gap-3 p-4 sm:p-5"
		use:enhance={() =>
			async ({ update }) => {
				await update({ reset: false });
			}}
	>
		<div class="min-w-56 flex-1">
			<TextField
				label="New category"
				name="name"
				bind:value={newName}
				placeholder="Gift boxes"
				maxlength={60}
				required
				error={form?.create?.error}
			/>
		</div>
		<Button type="submit" icon="add" class={form?.create?.error ? 'mb-5.5' : ''}>
			Add category
		</Button>
	</form>

	{#if data.categories.length === 0}
		<EmptyState icon="category" title="No categories yet">
			Add your first category above. You can put products in it from each product’s page.
		</EmptyState>
	{:else}
		<ul class="card divide-y divide-line overflow-hidden">
			{#each data.categories as c (c.id)}
				<li class="flex flex-wrap items-center gap-3 px-4 py-3 sm:px-5">
					{#if editing === c.id}
						<form
							method="POST"
							action="?/rename"
							class="flex flex-1 flex-wrap items-end gap-2"
							use:enhance={() =>
								async ({ update }) => {
									await update({ reset: false });
								}}
						>
							<input type="hidden" name="id" value={c.id} />
							<div class="min-w-48 flex-1">
								<TextField
									label="Category name"
									name="name"
									value={c.name}
									maxlength={60}
									required
									autofocus
									error={form?.rename?.id === c.id ? form.rename.error : null}
								/>
							</div>
							<Button type="submit" size="sm">Save</Button>
							<Button variant="ghost" size="sm" onclick={() => (editing = null)}>Cancel</Button>
						</form>
					{:else}
						<Icon name="folder" size={18} class="text-ink-mute" />
						<div class="min-w-0 flex-1">
							<p class="text-ui font-semibold text-ink">{c.name}</p>
							<p class="text-xs text-ink-mute">
								<a href="/admin/products?category={c.id}" class="link-underline">
									{c.productCount}
									{c.productCount === 1 ? 'product' : 'products'}
								</a>
							</p>
						</div>
						<Button variant="ghost" size="sm" icon="edit" onclick={() => (editing = c.id)}>
							Rename
						</Button>
						<form method="POST" action="?/delete" use:enhance>
							<input type="hidden" name="id" value={c.id} />
							<Button
								type="submit"
								variant="ghost"
								size="sm"
								icon="delete"
								aria-label="Delete {c.name}"
								title="Delete {c.name}"
								onclick={(e: MouseEvent) => {
									const msg = c.productCount
										? `Delete “${c.name}”? Its ${c.productCount} products stay in your catalog, without a category.`
										: `Delete “${c.name}”?`;
									if (!confirm(msg)) e.preventDefault();
								}}
							/>
						</form>
					{/if}
				</li>
			{/each}
		</ul>
	{/if}
</div>
