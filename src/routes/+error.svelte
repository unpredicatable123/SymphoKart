<script lang="ts">
	import { page } from '$app/state';
	import Logo from '$lib/components/Logo.svelte';

	const title = $derived(
		page.status === 404
			? 'Nothing here'
			: page.status >= 500
				? 'Something went wrong'
				: 'Not allowed'
	);
</script>

<svelte:head><title>{page.status} · SymphoKart</title></svelte:head>

<main id="main-content" class="flex min-h-dvh flex-col items-center justify-center gap-8 px-6">
	<Logo />
	<div class="card w-full max-w-md p-8 text-center">
		<p class="font-mono text-meta tracking-[0.06em] text-ink-mute">{page.status}</p>
		<h1 class="mt-2 text-xl font-semibold text-ink">{title}</h1>
		<p class="mt-2 text-sm text-ink-mute">
			{page.error?.message ?? 'Please check the address and try again.'}
		</p>
	</div>
</main>
