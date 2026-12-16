<script lang="ts">
	import { enhance } from '$app/forms';
	import Alert from '$lib/components/Alert.svelte';
	import Notify from '$lib/components/Notify.svelte';
	import Badge from '$lib/components/Badge.svelte';
	import Button from '$lib/components/Button.svelte';
	import Icon from '$lib/components/Icon.svelte';
	import PageHeader from '$lib/components/PageHeader.svelte';
	import TextField from '$lib/components/TextField.svelte';
	import { relativeTime } from '$lib/format';

	let { data, form } = $props();
	const d = $derived(data.domain);
	let busy = $state<string | null>(null);
	let copied = $state<string | null>(null);

	const step = $derived(!d ? 0 : d.status === 'pending' ? 1 : d.status === 'verified' ? 2 : 3);

	async function copy(value: string, key: string) {
		try {
			await navigator.clipboard.writeText(value);
			copied = key;
			setTimeout(() => (copied = copied === key ? null : copied), 1500);
		} catch {
			// Clipboard blocked: the value is on screen to select by hand.
		}
	}

	function submitting(key: string) {
		return () => {
			busy = key;
			return async ({ update }: { update: (o?: { reset?: boolean }) => Promise<void> }) => {
				await update({ reset: false });
				busy = null;
			};
		};
	}
</script>

<svelte:head><title>Domain · {data.store.name}</title></svelte:head>

<div class="mx-auto max-w-4xl space-y-6">
	<PageHeader
		title="Domain"
		description="Open your store at your own web address, such as www.mystore.com. Your SymphoKart address keeps working too."
	/>

	<Notify
		on={form}
		message={form && 'done' in form
			? form.done === 'removed'
				? `The domain was removed. Your store is still at ${data.subdomain}.`
				: form.done === 'added'
					? 'Domain saved. Next, add the DNS records below.'
					: 'DNS checked. The result is below.'
			: null}
	/>
	{#if form && 'message' in form && form.message}
		<Alert tone="danger">{form.message}</Alert>
	{/if}

	<section class="card p-5 sm:p-6">
		<div class="flex flex-wrap items-center justify-between gap-3">
			<div>
				<h2 class="section-title">SymphoKart address</h2>
				<p class="section-sub font-mono">{data.subdomain}</p>
			</div>
			<Badge tone="success">Always on</Badge>
		</div>
	</section>

	{#if !d}
		<section class="card p-5 sm:p-6">
			<h2 class="section-title">Connect your domain</h2>
			<p class="section-sub">
				Buy a domain from any provider (GoDaddy, Hostinger, BigRock, Google…), then enter it here.
				We show the two records to add there.
			</p>
			<form
				method="POST"
				action="?/add"
				class="mt-5 flex flex-col gap-3 sm:flex-row sm:items-start"
				use:enhance={submitting('add')}
			>
				<div class="flex-1">
					<TextField
						label="Domain"
						name="hostname"
						placeholder="www.mystore.com"
						autocomplete="off"
						spellcheck={false}
						value={form && 'hostname' in form ? String(form.hostname) : ''}
						error={form && 'error' in form ? String(form.error) : null}
						hint="A main domain (mystore.com) or a subdomain (shop.mystore.com)."
						required
					/>
				</div>
				<div class="sm:pt-[26px]">
					<Button type="submit" icon="add_link" loading={busy === 'add'}>Add domain</Button>
				</div>
			</form>
		</section>
	{:else}
		<section class="card overflow-hidden">
			<div class="flex flex-wrap items-start justify-between gap-4 p-5 sm:p-6">
				<div class="min-w-0">
					<h2 class="section-title font-mono break-all">{d.hostname}</h2>
					<p class="section-sub">
						{#if d.lastCheckedAt}
							Last checked {relativeTime(d.lastCheckedAt, data.now)}
						{:else}
							Not checked yet
						{/if}
					</p>
				</div>
				{#if d.status === 'active'}
					<Badge tone="success">Live</Badge>
				{:else if d.status === 'verified'}
					<Badge tone="info">Ownership confirmed</Badge>
				{:else}
					<Badge tone="warning">Waiting for DNS</Badge>
				{/if}
			</div>

			<!-- Progress -->
			<ol class="grid gap-px border-t border-line bg-line sm:grid-cols-3">
				{#each [{ n: 1, title: 'Add the DNS records', body: 'At your domain provider' }, { n: 2, title: 'Ownership confirmed', body: 'SymphoKart switches on SSL' }, { n: 3, title: 'Live', body: 'Secure at https://' }] as s (s.n)}
					<li class="flex items-start gap-3 bg-surface px-5 py-4 sm:px-6">
						<span
							class="grid size-7 shrink-0 place-items-center rounded-full text-xs font-semibold {step >
								s.n || step === 3
								? 'bg-brand-soft text-brand-ink'
								: step === s.n
									? 'bg-ink text-surface'
									: 'bg-surface-2 text-ink-mute'}"
							aria-hidden="true"
						>
							{#if step > s.n || step === 3}<Icon name="check" size={16} />{:else}{s.n}{/if}
						</span>
						<span class="min-w-0">
							<span class="block text-ui font-semibold text-ink">{s.title}</span>
							<span class="block text-xs text-ink-mute">{s.body}</span>
						</span>
					</li>
				{/each}
			</ol>

			<div class="space-y-4 border-t border-line p-5 sm:p-6">
				{#if d.status === 'active'}
					<p class="text-ui text-ink-soft">
						Your store is live at
						<a
							href="https://{d.hostname}"
							target="_blank"
							rel="noopener"
							class="font-semibold text-brand-ink hover:underline"
						>
							https://{d.hostname}
						</a>. Share this address with your customers.
					</p>
				{/if}
				{#if d.lastProblem}
					<Alert tone={d.status === 'pending' ? 'warning' : 'info'}>{d.lastProblem}</Alert>
				{/if}

				<details open={d.status !== 'active'}>
					<summary class="cursor-pointer text-ui font-semibold text-ink">DNS records</summary>
					<p class="mt-2 text-xs text-ink-mute">
						Add these at your domain provider, in its DNS settings. Leave TTL at its default. Remove
						any other A or CNAME record for the same name.
					</p>
					<div class="mt-3 overflow-x-auto rounded-xl border border-line">
						<table class="w-full text-left text-ui">
							<thead>
								<tr
									class="bg-surface-2 text-[10.5px] font-semibold tracking-[0.05em] text-ink-mute uppercase"
								>
									<th class="px-3 py-2">Type</th>
									<th class="px-3 py-2">Name</th>
									<th class="px-3 py-2">Value</th>
									<th class="px-3 py-2"><span class="sr-only">Status</span></th>
								</tr>
							</thead>
							<tbody class="divide-y divide-line">
								{#each d.records as r (r.type)}
									{@const done = r.type === 'TXT' ? !!d.verifiedAt : d.dnsOk}
									<tr>
										<td class="px-3 py-3 align-top font-semibold text-ink">{r.type}</td>
										<td class="px-3 py-3 align-top">
											<button
												type="button"
												class="interactive rounded font-mono text-ink hover:underline"
												title="Copy"
												onclick={() => copy(r.name, `${r.type}-name`)}
											>
												{r.name}
											</button>
											{#if copied === `${r.type}-name`}<span class="ml-1 text-xs text-brand-ink">
													Copied
												</span>{/if}
											<p class="mt-0.5 text-xs text-ink-mute">{r.purpose}</p>
										</td>
										<td class="px-3 py-3 align-top">
											<button
												type="button"
												class="interactive rounded font-mono break-all text-ink hover:underline"
												title="Copy"
												onclick={() => copy(r.value, `${r.type}-value`)}
											>
												{r.value}
											</button>
											{#if copied === `${r.type}-value`}<span class="ml-1 text-xs text-brand-ink">
													Copied
												</span>{/if}
										</td>
										<td class="px-3 py-3 text-right align-top">
											{#if d.lastCheckedAt}
												<Badge tone={done ? 'success' : 'neutral'}>
													{done ? 'Found' : 'Not yet'}
												</Badge>
											{/if}
										</td>
									</tr>
								{/each}
							</tbody>
						</table>
					</div>
					<p class="mt-2 text-xs text-ink-mute">
						If your provider wants full names, use
						<span class="font-mono">{d.records[0]?.fqdn}</span> for the TXT record. Click a name or value
						to copy it.
					</p>
					{#if d.www}
						<p class="mt-2 text-xs text-ink-mute">
							Optional: so <span class="font-mono">{d.www}</span> also works, add a CNAME record
							named
							<span class="font-mono">www</span> with the value
							<span class="font-mono">{data.targets.cname}</span>. SymphoKart sends those visitors
							to
							<span class="font-mono">{d.hostname}</span>.
						</p>
					{/if}
				</details>

				<div class="flex flex-wrap items-center gap-2">
					<form method="POST" action="?/check" use:enhance={submitting('check')}>
						<Button
							type="submit"
							variant={d.status === 'active' ? 'secondary' : 'primary'}
							icon="refresh"
							loading={busy === 'check'}
						>
							{d.status === 'active' ? 'Check again' : 'Check DNS'}
						</Button>
					</form>
					<form
						method="POST"
						action="?/remove"
						use:enhance={(e) => {
							if (
								!confirm(
									`Remove ${d.hostname}? Customers can no longer reach your store at it. Your SymphoKart address keeps working.`
								)
							) {
								e.cancel();
								return;
							}
							return submitting('remove')();
						}}
					>
						<Button type="submit" variant="ghost" loading={busy === 'remove'}>Remove domain</Button>
					</form>
				</div>
			</div>
		</section>
	{/if}

	<section class="card p-5 text-ui sm:p-6">
		<h2 class="section-title">Good to know</h2>
		<ul class="mt-3 list-disc space-y-1.5 pl-5 text-ink-soft">
			<li>DNS changes usually show within an hour, but can take up to 48 hours.</li>
			<li>
				After ownership is confirmed, SymphoKart sets up the secure certificate (https) for you,
				usually within one working day.
			</li>
			<li>
				Your store admin works on your domain too, at <span class="font-mono">/admin</span>. You
				sign in there separately.
			</li>
			<li>
				For live Razorpay payments, add the domain to your website details in the Razorpay dashboard
				if Razorpay asks.
			</li>
		</ul>
	</section>
</div>
