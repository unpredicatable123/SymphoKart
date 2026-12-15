<script lang="ts">
	import { enhance } from '$app/forms';
	import Alert from '$lib/components/Alert.svelte';
	import Badge from '$lib/components/Badge.svelte';
	import Button from '$lib/components/Button.svelte';
	import Icon from '$lib/components/Icon.svelte';
	import PageHeader from '$lib/components/PageHeader.svelte';
	import TextField from '$lib/components/TextField.svelte';
	import { formatDateTime } from '$lib/format';

	let { data, form } = $props();
	let busy = $state(false);
	let replacing = $state(false);
	let webhookBusy = $state(false);
	let copied = $state(false);

	const c = $derived(data.connection);
	const showForm = $derived(data.canManage && data.configured && (!c || replacing));
	const errors = $derived(
		(form && 'errors' in form ? form.errors : undefined) as
			{ keyId?: string; keySecret?: string } | undefined
	);

	$effect(() => {
		if (form && 'connected' in form) replacing = false;
	});
</script>

<svelte:head><title>Payments · {data.store.name}</title></svelte:head>

<div class="mx-auto max-w-3xl space-y-6">
	<PageHeader
		title="Payments"
		description="Connect your own Razorpay account. Customer payments go straight to you; SymphoKart never holds your money."
	/>

	{#if form && 'connected' in form}
		<Alert tone="success">
			Razorpay is connected. The keys were checked with Razorpay and saved securely.
		</Alert>
	{:else if form && 'disconnected' in form}
		<Alert tone="info">
			Razorpay is disconnected. Customers cannot pay until you connect it again.
		</Alert>
	{:else if form && 'webhookSaved' in form}
		<Alert tone="success">
			Webhook secret saved. Razorpay's payment updates will now be accepted.
		</Alert>
	{:else if form && 'webhookCleared' in form}
		<Alert tone="info">Webhook secret removed.</Alert>
	{:else if form && 'message' in form}
		<Alert tone="danger">{form.message}</Alert>
	{/if}

	<section class="card overflow-hidden">
		<div class="flex flex-wrap items-center justify-between gap-4 p-5 sm:p-6">
			<div class="flex items-center gap-3.5">
				<span
					class="grid size-11 place-items-center rounded-xl border border-line bg-surface-2 text-ink-soft"
				>
					<Icon name="account_balance" size={22} />
				</span>
				<div>
					<h2 class="section-title">Razorpay</h2>
					<p class="section-sub">UPI, cards, net banking and wallets.</p>
				</div>
			</div>
			{#if c}
				<Badge tone={c.mode === 'live' ? 'success' : 'warning'}>
					{c.mode === 'live' ? 'Connected · Live' : 'Connected · Test mode'}
				</Badge>
			{:else}
				<Badge tone="neutral">Not connected</Badge>
			{/if}
		</div>

		{#if c && !replacing}
			<dl
				class="grid gap-x-6 gap-y-3 border-t border-line px-5 py-4 text-ui sm:grid-cols-[10rem_1fr] sm:px-6"
			>
				<dt class="text-ink-mute">Key ID</dt>
				<dd class="font-mono text-[12.5px] text-ink">{c.keyId}</dd>
				<dt class="text-ink-mute">Key secret</dt>
				<dd class="text-ink-soft">Saved and encrypted. It is never shown again.</dd>
				<dt class="text-ink-mute">Checked with Razorpay</dt>
				<dd class="text-ink-soft">{formatDateTime(c.verifiedAt)}</dd>
			</dl>
			{#if c.mode === 'test'}
				<div class="border-t border-line px-5 py-3.5 sm:px-6">
					<p class="text-xs text-ink-mute">
						Test mode takes no real money. Switch to live keys from your Razorpay dashboard before
						opening your store.
					</p>
				</div>
			{/if}
			{#if data.canManage}
				<div
					class="flex flex-wrap justify-end gap-2 border-t border-line bg-surface-2 px-5 py-3 sm:px-6"
				>
					<form method="POST" action="?/disconnect" use:enhance>
						<Button
							type="submit"
							variant="destructive"
							icon="link_off"
							onclick={(e: MouseEvent) => {
								if (
									!confirm(
										'Disconnect Razorpay? Customers will not be able to pay until you connect it again.'
									)
								)
									e.preventDefault();
							}}
						>
							Disconnect
						</Button>
					</form>
					<Button variant="secondary" icon="key" onclick={() => (replacing = true)}>
						Replace keys
					</Button>
				</div>
			{/if}
		{/if}

		{#if showForm}
			<form
				method="POST"
				action="?/connect"
				class="border-t border-line"
				autocomplete="off"
				use:enhance={() => {
					busy = true;
					return async ({ update }) => {
						await update();
						busy = false;
					};
				}}
			>
				<div class="flex flex-col gap-4 p-5 sm:p-6">
					<ol class="list-decimal space-y-1 pl-5 text-ui text-ink-soft">
						<li>Sign in to your Razorpay dashboard.</li>
						<li>
							Go to <span class="font-medium text-ink">Account &amp; Settings → API Keys</span> and generate
							a key.
						</li>
						<li>
							Copy the key ID and key secret here. Use test keys first if you want to try things
							out.
						</li>
					</ol>
					<TextField
						label="Key ID"
						name="keyId"
						value={form && 'keyId' in form ? form.keyId : ''}
						required
						spellcheck={false}
						autocapitalize="none"
						placeholder="rzp_live_…"
						class="font-mono"
						error={errors?.keyId}
					/>
					<TextField
						label="Key secret"
						name="keySecret"
						type="password"
						required
						autocomplete="new-password"
						spellcheck={false}
						hint="Encrypted before it is saved. Nobody at SymphoKart can read it."
						error={errors?.keySecret}
					/>
				</div>
				<div
					class="flex flex-wrap items-center justify-between gap-3 border-t border-line bg-surface-2 px-5 py-3 sm:px-6"
				>
					<p class="flex items-center gap-1.5 text-xs text-ink-mute">
						<Icon name="lock" size={15} /> We check the keys with Razorpay before saving.
					</p>
					<div class="flex gap-2">
						{#if replacing}
							<Button variant="secondary" onclick={() => (replacing = false)}>Cancel</Button>
						{/if}
						<Button type="submit" icon="link" loading={busy}>Connect Razorpay</Button>
					</div>
				</div>
			</form>
		{:else if !c && !data.canManage}
			<p class="border-t border-line px-5 py-4 text-ui text-ink-mute sm:px-6">
				Ask the store owner to connect Razorpay.
			</p>
		{:else if !c && !data.configured}
			<p class="border-t border-line px-5 py-4 text-ui text-ink-mute sm:px-6">
				Connecting payments is not available yet. Please contact SymphoKart support.
			</p>
		{/if}
	</section>

	{#if c}
		<section class="card overflow-hidden">
			<div class="flex flex-wrap items-center justify-between gap-4 p-5 sm:p-6">
				<div>
					<h2 class="section-title">Payment updates (webhook)</h2>
					<p class="section-sub">
						Confirms an order even if the customer closes the page before returning to your store.
					</p>
				</div>
				<Badge tone={c.hasWebhookSecret ? 'success' : 'neutral'}>
					{c.hasWebhookSecret ? 'Set up' : 'Not set up'}
				</Badge>
			</div>
			<div class="space-y-4 border-t border-line p-5 sm:p-6">
				<ol class="list-decimal space-y-1.5 pl-5 text-ui text-ink-soft">
					<li>
						In Razorpay, open <span class="font-medium text-ink">
							Account &amp; Settings → Webhooks
						</span>
						and add a new webhook{c.mode === 'test' ? ' (in test mode)' : ''}.
					</li>
					<li>
						Webhook URL:
						<span class="inline-flex flex-wrap items-center gap-1.5">
							<code class="rounded-md bg-surface-2 px-1.5 py-0.5 font-mono text-[12px] text-ink">
								{data.webhookUrl}
							</code>
							<button
								type="button"
								class="text-xs font-medium text-brand-strong hover:underline"
								onclick={async () => {
									await navigator.clipboard.writeText(data.webhookUrl);
									copied = true;
									setTimeout(() => (copied = false), 2000);
								}}
							>
								{copied ? 'Copied' : 'Copy'}
							</button>
						</span>
					</li>
					<li>
						Type a secret of your own, and tick the
						<span class="font-medium text-ink">payment.captured</span>,
						<span class="font-medium text-ink">order.paid</span>,
						<span class="font-medium text-ink">refund.processed</span> and
						<span class="font-medium text-ink">refund.failed</span> events.
					</li>
					<li>Paste the same secret below.</li>
				</ol>
				{#if /localhost|127\.0\.0\.1/.test(data.webhookUrl)}
					<Alert tone="info">
						Razorpay cannot reach a localhost address, so it will refuse this URL. That is fine
						while testing: checkout confirms payments on its own. Add the webhook once the store
						runs on its real domain.
					</Alert>
				{/if}
				{#if data.canManage}
					<form
						method="POST"
						action="?/webhook"
						autocomplete="off"
						class="flex flex-wrap items-end gap-3"
						use:enhance={() => {
							webhookBusy = true;
							return async ({ update }) => {
								await update();
								webhookBusy = false;
							};
						}}
					>
						<div class="min-w-64 flex-1">
							<TextField
								label={c.hasWebhookSecret ? 'Replace webhook secret' : 'Webhook secret'}
								name="webhookSecret"
								type="password"
								autocomplete="new-password"
								spellcheck={false}
								required
								error={form && 'webhookError' in form ? form.webhookError : undefined}
								hint="Encrypted before it is saved."
							/>
						</div>
						<Button type="submit" icon="save" loading={webhookBusy} class="sm:mb-6">
							Save secret
						</Button>
					</form>
					{#if c.hasWebhookSecret}
						<form method="POST" action="?/clearWebhook" use:enhance>
							<button
								type="submit"
								class="text-xs font-medium text-ink-mute hover:text-danger-strong"
							>
								Remove the saved secret
							</button>
						</form>
					{/if}
				{/if}
			</div>
		</section>
	{/if}
</div>
