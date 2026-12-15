<script lang="ts">
	import { enhance } from '$app/forms';
	import Button from '$lib/components/Button.svelte';
	import Badge from '$lib/components/Badge.svelte';
	import Alert from '$lib/components/Alert.svelte';
	import Icon from '$lib/components/Icon.svelte';
	import StoreStatusBadge from '$lib/components/StoreStatusBadge.svelte';
	import ActivityList from '$lib/components/ActivityList.svelte';
	import TextField from '$lib/components/TextField.svelte';
	import { formatPhone } from '$lib/phone';
	import { formatDate, formatDateTime, formatINR, relativeTime } from '$lib/format';
	import { inviteState } from '$lib/invite';

	let { data, form } = $props();

	const owner = $derived(data.team.find((m) => m.role === 'owner'));
	const pending = $derived(owner?.status === 'invited');
	const invite = $derived(
		inviteState(
			owner?.status ?? null,
			data.latestInvite && !data.latestInvite.acceptedAt ? data.latestInvite.expiresAt : null,
			data.now
		)
	);
	const unpaid = $derived(data.store.status === 'awaiting_payment');
	const sub = $derived(data.subscription);
	let confirmingDelete = $state(false);
	let confirmingPaid = $state(false);
	let busy = $state<string | null>(null);
	const track = (key: string) => () => {
		busy = key;
		return async ({ update }: { update: (o?: { reset?: boolean }) => Promise<void> }) => {
			await update({ reset: false });
			busy = null;
			confirmingPaid = false;
		};
	};
</script>

<svelte:head><title>{data.store.name} · Sympho Admin</title></svelte:head>

<div class="mx-auto max-w-6xl space-y-8">
	<a
		href="/stores"
		class="inline-flex items-center gap-1 text-xs font-semibold text-ink-mute hover:text-ink"
	>
		<Icon name="arrow_back" size={16} /> Stores
	</a>

	<header class="flex flex-wrap items-end justify-between gap-6">
		<div class="min-w-0">
			<div class="flex flex-wrap items-center gap-3">
				<h1 class="text-2xl font-semibold tracking-tight text-ink">{data.store.name}</h1>
				<StoreStatusBadge status={data.store.status} />
			</div>
			<p class="mt-1 font-mono text-[11.5px] text-ink-mute">{data.host}</p>
		</div>
		<div class="flex flex-wrap items-center gap-2">
			<Button
				href={data.storefrontUrl}
				variant="secondary"
				trailingIcon="open_in_new"
				target="_blank"
				rel="noopener"
			>
				Open storefront
			</Button>
			{#if pending}
				{#if confirmingDelete}
					<span class="text-ui text-ink-mute">Delete this store and its invite?</span>
					<Button variant="secondary" onclick={() => (confirmingDelete = false)}>Cancel</Button>
					<form method="POST" action="?/deleteStore" use:enhance>
						<Button type="submit" variant="destructive" icon="delete">Yes, delete</Button>
					</form>
				{:else}
					{#if unpaid}
						<form method="POST" action="?/resendPayment" use:enhance={track('pay-email')}>
							<Button type="submit" icon="forward_to_inbox" loading={busy === 'pay-email'}>
								Resend payment email
							</Button>
						</form>
					{:else}
						<form method="POST" action="?/resendInvite" use:enhance={track('invite')}>
							<Button type="submit" icon="forward_to_inbox" loading={busy === 'invite'}>
								Resend link
							</Button>
						</form>
					{/if}
					<Button variant="destructive" icon="delete" onclick={() => (confirmingDelete = true)}>
						Delete
					</Button>
				{/if}
			{/if}
		</div>
	</header>

	{#if form?.message}
		<Alert tone={form.tone}>{form.message}</Alert>
	{:else if data.onboarded === 'sent'}
		<Alert tone="success">
			Store created. The payment email is on its way to <strong>{owner?.email}</strong>. Confirm the
			payment below once it reaches SymphoKart's account; the setup invite goes out then.
		</Alert>
	{:else if data.onboarded === 'saved'}
		<Alert tone="info">
			Store created. Resend is not set up (no RESEND_API_KEY), so the payment email to
			<strong>{owner?.email}</strong> was saved to the dev mailbox instead. Open the newest
			<code>.html</code> file in <code>.mail/</code> in your browser.
		</Alert>
	{:else if data.onboarded === 'failed'}
		<Alert tone="danger">
			Store created, but the payment email could not be sent. Use “Resend payment email” to try
			again.
		</Alert>
	{/if}

	<div class="grid gap-6 lg:grid-cols-[1fr_20rem]">
		<div class="space-y-6">
			{#if sub}
				<section class="card p-5 sm:p-6">
					<div class="flex flex-wrap items-center justify-between gap-3">
						<div class="flex items-center gap-2">
							<h2 class="section-title">Subscription</h2>
							{#if sub.status === 'awaiting_payment'}
								<Badge tone="warning">
									{unpaid ? 'Awaiting payment' : 'Renewal awaiting payment'}
								</Badge>
							{:else if sub.status === 'active'}
								<Badge tone="success">Paid</Badge>
							{:else}
								<Badge tone="neutral">Ended</Badge>
							{/if}
						</div>
						{#if sub.status === 'awaiting_payment' && data.paymentPageUrl}
							<a
								href={data.paymentPageUrl}
								target="_blank"
								rel="noopener"
								class="link-underline inline-flex items-center gap-1 text-xs font-semibold text-brand-strong"
							>
								Payment page <Icon name="open_in_new" size={14} />
							</a>
						{/if}
					</div>

					<dl class="mt-4 grid gap-x-6 gap-y-3 text-ui sm:grid-cols-2">
						<div class="flex justify-between gap-4">
							<dt class="text-ink-mute">Plan</dt>
							<dd class="font-medium text-ink">{data.planLabel}</dd>
						</div>
						<div class="flex justify-between gap-4">
							<dt class="text-ink-mute">Price + GST</dt>
							<dd class="text-ink tabular-nums">
								{formatINR(sub.pricePaise)} + {formatINR(sub.gstPaise)}
							</dd>
						</div>
						<div class="flex justify-between gap-4">
							<dt class="text-ink-mute">Total</dt>
							<dd class="font-semibold text-ink tabular-nums">{formatINR(sub.totalPaise)}</dd>
						</div>
						<div class="flex justify-between gap-4">
							<dt class="text-ink-mute">Reference</dt>
							<dd class="font-mono text-[11.5px] text-ink select-all">{sub.paymentReference}</dd>
						</div>
						{#if sub.status !== 'awaiting_payment'}
							<div class="flex justify-between gap-4">
								<dt class="text-ink-mute">Paid on</dt>
								<dd class="text-ink tabular-nums">{formatDate(sub.paidAt)}</dd>
							</div>
							<div class="flex justify-between gap-4">
								<dt class="text-ink-mute">UPI transaction</dt>
								<dd class="font-mono text-[11.5px] text-ink">{sub.upiTransactionId}</dd>
							</div>
							<div class="flex justify-between gap-4">
								<dt class="text-ink-mute">Runs</dt>
								<dd class="text-ink tabular-nums">
									{formatDate(sub.startsAt)} → {formatDate(sub.endsAt)}
								</dd>
							</div>
							<div class="flex justify-between gap-4">
								<dt class="text-ink-mute">Invoice</dt>
								<dd>
									{#if data.invoice}
										<a
											href="/billing/subscriptions/invoice/{data.invoice.id}"
											class="link-underline font-mono text-[11.5px] font-semibold text-brand-strong"
										>
											{data.invoice.number}
										</a>
									{:else}
										<form method="POST" action="?/createInvoice" use:enhance={track('invoice')}>
											<Button type="submit" size="sm" icon="add" loading={busy === 'invoice'}>
												Create invoice
											</Button>
										</form>
									{/if}
								</dd>
							</div>
						{:else}
							<div class="flex justify-between gap-4 sm:col-span-2">
								<dt class="text-ink-mute">Requested</dt>
								<dd class="text-ink tabular-nums">{formatDateTime(sub.createdAt)}</dd>
							</div>
						{/if}
					</dl>

					{#if sub.status === 'awaiting_payment'}
						<div class="mt-5 rounded-xl border border-line bg-surface-2 p-4">
							<p class="text-ui text-ink-soft">
								When <strong class="text-ink">{formatINR(sub.totalPaise)}</strong> with the note
								<span class="font-mono text-[11.5px] text-ink">{sub.paymentReference}</span> reaches
								SymphoKart's account, enter its UPI transaction ID.
								{#if unpaid}
									The subscription starts today and the owner gets the setup invite.
								{:else}
									The owner asked for this renewal from their admin. It starts when the current plan
									ends (today if it has ended), and the invoice is emailed to them.
								{/if}
							</p>
							<form
								method="POST"
								action="?/markPaid"
								use:enhance={track('paid')}
								class="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end"
							>
								<div class="flex-1">
									<TextField
										label="UPI transaction ID (UTR)"
										name="upiTransactionId"
										placeholder="412345678901"
										autocomplete="off"
										required
										class="font-mono"
										error={form && 'field' in form ? form.message : null}
									/>
								</div>
								{#if confirmingPaid}
									<Button variant="secondary" onclick={() => (confirmingPaid = false)}>
										Cancel
									</Button>
									<Button type="submit" icon="check" loading={busy === 'paid'}>
										Yes, payment received
									</Button>
								{:else}
									<Button icon="payments" onclick={() => (confirmingPaid = true)}>
										Mark as paid
									</Button>
								{/if}
							</form>
							{#if !unpaid}
								<form
									method="POST"
									action="?/cancelRenewal"
									use:enhance={track('cancel-renewal')}
									class="mt-3"
								>
									<Button
										type="submit"
										variant="ghost"
										size="sm"
										loading={busy === 'cancel-renewal'}
										title="Only if no payment was made"
									>
										Cancel renewal request
									</Button>
								</form>
							{/if}
						</div>
					{/if}
				</section>
			{/if}

			<section class="card overflow-hidden">
				<div class="flex items-center justify-between px-5 py-4 sm:px-6">
					<div>
						<h2 class="section-title">Team</h2>
						<p class="section-sub">People who can sign in to this store’s admin.</p>
					</div>
				</div>
				<div class="overflow-x-auto border-t border-line">
					<table class="w-full text-left">
						<thead>
							<tr class="bg-surface-2">
								{#each ['Name', 'Role', 'Status', 'Last sign-in'] as h, i (h)}
									<th
										scope="col"
										class="px-3.5 py-2.5 text-2xs font-semibold tracking-[0.05em] text-ink-mute uppercase first:pl-5 sm:first:pl-6 {i ===
										3
											? 'text-right'
											: ''}"
									>
										{h}
									</th>
								{/each}
							</tr>
						</thead>
						<tbody class="divide-y divide-line">
							{#each data.team as m (m.id)}
								<tr class="text-ui text-ink-soft">
									<td class="py-3 pr-3.5 pl-5 sm:pl-6">
										<div class="font-semibold text-ink">{m.name}</div>
										<div class="text-meta text-ink-mute">
											{m.email}{#if m.phone}<span> · {formatPhone(m.phone)}</span>{/if}
										</div>
									</td>
									<td class="px-3.5 py-3 capitalize">{m.role}</td>
									<td class="px-3.5 py-3">
										{#if m.status === 'active'}
											<Badge tone="success">Active</Badge>
										{:else if unpaid}
											<Badge tone="neutral">Invite after payment</Badge>
										{:else if m.status === 'invited' && m.role === 'owner' && invite === 'active'}
											<Badge tone="warning">Pending (active)</Badge>
										{:else if m.status === 'invited'}
											<Badge tone="danger">Pending (inactive)</Badge>
										{:else}
											<Badge tone="neutral">Disabled</Badge>
										{/if}
									</td>
									<td class="num px-3.5 py-3 font-mono text-[11.5px]">
										{m.lastLoginAt ? relativeTime(m.lastLoginAt, data.now) : 'Never'}
									</td>
								</tr>
							{/each}
						</tbody>
					</table>
				</div>
			</section>

			<section class="card overflow-hidden">
				<div class="px-5 py-4 sm:px-6">
					<h2 class="section-title">Recent activity</h2>
					<p class="section-sub">
						Onboarding, invites, sign-ins and status changes for this store.
					</p>
				</div>
				<div class="border-t border-line">
					{#if data.activity.length}
						<ActivityList entries={data.activity} now={data.now} showStore={false} />
					{:else}
						<p class="px-5 py-6 text-ui text-ink-mute sm:px-6">Nothing recorded yet.</p>
					{/if}
				</div>
			</section>

			<section class="flex items-start gap-3 rounded-2xl border border-dashed border-line-2 p-5">
				<Icon name="lock" size={20} class="mt-0.5 text-ink-mute" />
				<div>
					<p class="text-sm font-semibold text-ink">Store data stays private</p>
					<p class="mt-1 text-ui text-ink-mute">
						Products, orders and customers are only visible through a support session the merchant
						approves. Every such visit is logged.
					</p>
				</div>
			</section>
		</div>

		<aside class="space-y-6">
			<section class="card p-5">
				<h2 class="section-title">Details</h2>
				<dl class="mt-4 space-y-3 text-ui">
					<div class="flex justify-between gap-4">
						<dt class="text-ink-mute">Onboarded</dt>
						<dd class="text-ink tabular-nums">{formatDate(data.store.createdAt)}</dd>
					</div>
					<div class="flex justify-between gap-4">
						<dt class="text-ink-mute">Address</dt>
						<dd class="truncate font-mono text-[11.5px] text-ink">{data.store.slug}</dd>
					</div>
					{#if data.latestInvite}
						<div class="flex justify-between gap-4">
							<dt class="text-ink-mute">Invite sent</dt>
							<dd class="text-ink tabular-nums">{formatDateTime(data.latestInvite.createdAt)}</dd>
						</div>
						<div class="flex justify-between gap-4">
							<dt class="text-ink-mute">
								{data.latestInvite.acceptedAt ? 'Accepted' : 'Expires'}
							</dt>
							<dd class="text-ink tabular-nums">
								{formatDateTime(data.latestInvite.acceptedAt ?? data.latestInvite.expiresAt)}
							</dd>
						</div>
					{/if}
				</dl>
			</section>

			<section class="card p-5">
				<h2 class="section-title">Store status</h2>
				{#if data.store.status === 'suspended'}
					<p class="section-sub mt-1">The storefront is offline because the subscription ended.</p>
					<form method="POST" action="?/reinstate" use:enhance class="mt-4">
						<Button type="submit" variant="secondary" block icon="restart_alt">
							Bring store back online
						</Button>
					</form>
				{:else}
					<p class="section-sub mt-1">
						A store goes offline only automatically, when its subscription ends. The owner renews
						from Settings → Subscription in their admin.
					</p>
				{/if}
			</section>
		</aside>
	</div>
</div>
