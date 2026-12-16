<script lang="ts">
	import { page } from '$app/state';
	import Button from '$lib/components/Button.svelte';
	import Icon from '$lib/components/Icon.svelte';

	let { data, children } = $props();

	const tabs = $derived([
		{ href: '/account', label: 'Orders', icon: 'receipt_long' },
		{ href: '/account/addresses', label: 'Addresses', icon: 'location_on' },
		{ href: '/account/details', label: 'Your details', icon: 'person' },
		...(data.referral ? [{ href: '/account/refer', label: 'Refer a friend', icon: 'redeem' }] : [])
	]);
	const current = $derived(
		tabs.findLast((t) => page.url.pathname === t.href || page.url.pathname.startsWith(t.href + '/'))
			?.href
	);
</script>

<div class="mx-auto max-w-4xl px-4 pt-8 sm:px-8">
	<div class="flex flex-wrap items-end justify-between gap-4">
		<div>
			<h1 class="text-2xl font-semibold tracking-[-0.025em] text-ink">
				Hello, {data.me.name.split(' ')[0]}
			</h1>
			<p class="mt-1 text-sm text-ink-mute">{data.me.email}</p>
		</div>
		<form method="POST" action="/account/logout">
			<Button type="submit" variant="secondary" icon="logout">Sign out</Button>
		</form>
	</div>

	<nav aria-label="Account" class="-mx-4 mt-6 overflow-x-auto px-4 sm:mx-0 sm:px-0">
		<ul class="flex gap-1 border-b border-line">
			{#each tabs as t (t.href)}
				<li>
					<a
						href={t.href}
						aria-current={current === t.href ? 'page' : undefined}
						class="interactive -mb-px flex items-center gap-1.5 border-b-2 px-3 py-2.5 text-sm font-medium whitespace-nowrap {current ===
						t.href
							? 'border-brand text-ink'
							: 'border-transparent text-ink-mute hover:text-ink'}"
					>
						<Icon name={t.icon} size={18} />
						{t.label}
					</a>
				</li>
			{/each}
		</ul>
	</nav>

	<div class="mt-6">{@render children()}</div>
</div>
