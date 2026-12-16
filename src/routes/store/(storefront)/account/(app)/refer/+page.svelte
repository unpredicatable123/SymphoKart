<script lang="ts">
	import Badge from '$lib/components/Badge.svelte';
	import Button from '$lib/components/Button.svelte';
	import Icon from '$lib/components/Icon.svelte';
	import { formatDate, formatRupees } from '$lib/format';

	let { data } = $props();

	let copied = $state<string | null>(null);
	async function copy(text: string) {
		try {
			await navigator.clipboard.writeText(text);
			copied = text;
			setTimeout(() => (copied = copied === text ? null : copied), 2000);
		} catch {
			// Clipboard blocked: the link is on screen to select by hand.
		}
	}

	const message = $derived(
		data.terms && data.invite
			? `Here is ${formatRupees(data.terms.friendPaise)} off your first order at ${data.store.name}: ${data.invite.link}`
			: ''
	);
	const statuses = {
		ready: { tone: 'success', label: 'Ready to use' },
		used: { tone: 'neutral', label: 'Used' },
		expired: { tone: 'neutral', label: 'Expired' }
	} as const;
</script>

<svelte:head><title>Refer a friend · {data.store.name}</title></svelte:head>

<div class="space-y-6">
	{#if data.terms && data.invite}
		{@const t = data.terms}
		{@const invite = data.invite}
		<section class="overflow-hidden rounded-2xl border border-line bg-surface shadow-sm">
			<div class="bg-brand-soft p-5 sm:p-7">
				<h2 class="text-xl text-ink sm:text-2xl">
					Give {formatRupees(t.friendPaise)}, get {formatRupees(t.rewardPaise)}
				</h2>
				<p class="mt-2 max-w-xl text-sm leading-relaxed text-ink-soft">
					Friends get {formatRupees(t.friendPaise)} off their first order of {formatRupees(
						t.minSubtotalPaise
					)} or more. When it is delivered, we email you a coupon for {formatRupees(t.rewardPaise)} off.
				</p>
			</div>
			<div class="space-y-4 p-5 sm:p-7">
				<div>
					<p class="text-sm font-medium text-ink-soft" id="invite-link">Your invite link</p>
					<div class="mt-1.5 flex flex-wrap gap-2">
						<input
							readonly
							aria-labelledby="invite-link"
							value={invite.link}
							onfocus={(e) => e.currentTarget.select()}
							class="h-11 min-w-0 flex-1 basis-60 rounded-xl border border-line-2 bg-surface-2 px-3 text-sm text-ink"
						/>
						<Button
							size="lg"
							variant="secondary"
							icon="content_copy"
							onclick={() => copy(invite.link)}
						>
							{copied === invite.link ? 'Copied' : 'Copy link'}
						</Button>
					</div>
				</div>
				<div class="flex flex-wrap items-center gap-x-5 gap-y-3">
					<Button
						size="lg"
						href="https://wa.me/?text={encodeURIComponent(message)}"
						target="_blank"
						rel="noopener noreferrer"
						icon="send"
					>
						Share on WhatsApp
					</Button>
					<p class="text-sm text-ink-mute">
						Or tell them the code <span class="font-mono font-semibold text-ink">
							{invite.code}
						</span>
					</p>
				</div>
			</div>
		</section>
	{/if}

	<section class="rounded-2xl border border-line bg-surface p-5 shadow-sm sm:p-6">
		<h2 class="font-semibold text-ink">Your coupons</h2>
		{#if data.rewards.length}
			<ul class="mt-3 divide-y divide-line">
				{#each data.rewards as r (r.id)}
					<li class="flex flex-wrap items-center justify-between gap-3 py-3">
						<div>
							<p class="font-mono text-sm font-semibold text-ink">{r.code}</p>
							<p class="mt-0.5 text-xs text-ink-mute">
								{formatRupees(r.amountPaise)} off orders of {formatRupees(r.minSubtotalPaise)} or more{r.status ===
									'ready' && r.endsAt
									? `, until ${formatDate(r.endsAt)}`
									: ''}
							</p>
						</div>
						<div class="flex items-center gap-2">
							<Badge tone={statuses[r.status].tone}>{statuses[r.status].label}</Badge>
							{#if r.status === 'ready'}
								<Button variant="ghost" size="sm" icon="content_copy" onclick={() => copy(r.code)}>
									{copied === r.code ? 'Copied' : 'Copy'}
								</Button>
							{/if}
						</div>
					</li>
				{/each}
			</ul>
		{:else}
			<p class="mt-2 text-sm text-ink-mute">
				Coupons you earn show up here once a friend's order is delivered.
			</p>
		{/if}
	</section>

	{#if data.friendOrders.length}
		<section class="rounded-2xl border border-line bg-surface p-5 shadow-sm sm:p-6">
			<h2 class="font-semibold text-ink">Friends who ordered</h2>
			<ul class="mt-3 divide-y divide-line">
				{#each data.friendOrders as f, i (i)}
					<li class="flex items-center justify-between gap-3 py-3 text-sm">
						<span class="flex items-center gap-2 text-ink">
							<Icon name="person" size={18} class="text-ink-mute" />
							{f.friend}
							<span class="text-xs text-ink-mute">{formatDate(f.paidAt)}</span>
						</span>
						<span class="text-right text-xs text-ink-mute">
							{f.rewarded
								? 'Coupon earned'
								: f.settled
									? 'No coupon: sent to your own phone number'
									: 'On its way: coupon after delivery'}
						</span>
					</li>
				{/each}
			</ul>
		</section>
	{/if}
</div>
