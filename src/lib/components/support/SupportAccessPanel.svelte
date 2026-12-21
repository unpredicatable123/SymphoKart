<script lang="ts">
	import { enhance } from '$app/forms';
	import Button from '$lib/components/Button.svelte';
	import Badge from '$lib/components/Badge.svelte';
	import SelectField from '$lib/components/SelectField.svelte';
	import TextareaField from '$lib/components/TextareaField.svelte';
	import { formatDateTime } from '$lib/format';
	import { ticketRef } from '$lib/tickets';
	import {
		durationText,
		REASON_MAX,
		SUPPORT_DURATIONS,
		supportStatus,
		SUPPORT_STATUS_LABEL,
		SUPPORT_STATUS_TONE,
		type SupportStoredStatus
	} from '$lib/support-access';

	/**
	 * Support access for one ticket in Sympho Admin: ask the store owner, see
	 * the answer, open the store read-only, add time (the owner is emailed,
	 * not asked again), end it (which resolves the ticket and emails the
	 * merchant), or withdraw. The page
	 * must spread supportAccessActions into its actions.
	 */
	let {
		ticket,
		requests,
		meId,
		now,
		form,
		startOpen = false
	}: {
		ticket: { id: string; number: number; subject: string; storeName: string };
		requests: {
			id: string;
			platformUserId: string;
			requestedBy: string;
			durationHours: number;
			status: SupportStoredStatus;
			createdAt: Date | string;
			expiresAt: Date | string | null;
			declineReason: string | null;
		}[];
		meId: string;
		now: number;
		/** The page's action result; only parts naming this ticket are used. */
		form: unknown;
		/** Show the request form straight away (the list opens the panel to ask). */
		startOpen?: boolean;
	} = $props();

	const rows = $derived(requests.map((r) => ({ ...r, state: supportStatus(r, now) })));
	const hasOpen = $derived(rows.some((r) => r.state === 'pending' || r.state === 'active'));

	type AccessForm = {
		ticketId?: string;
		accessErrors?: Record<string, string>;
		accessValues?: { reason?: string; durationHours?: string };
	};
	const mine = $derived(
		form && typeof form === 'object' && (form as AccessForm).ticketId === ticket.id
			? (form as AccessForm)
			: null
	);
	const errors = $derived(mine?.accessErrors ?? {});
	const values = $derived({
		reason: mine?.accessValues?.reason ?? `${ticketRef(ticket.number)}: ${ticket.subject}`,
		durationHours: mine?.accessValues?.durationHours ?? '4'
	});

	// svelte-ignore state_referenced_locally
	let asking = $state(startOpen);
	/** The open Add time or End access form, by request id. */
	let extending = $state<string | null>(null);
	$effect(() => {
		if (Object.keys(errors).length) asking = true;
	});

	let busy = $state<string | null>(null);
	const submit = (key: string, after?: () => void) => () => {
		busy = key;
		return async ({ update }: { update: () => Promise<void> }) => {
			await update();
			busy = null;
			after?.();
		};
	};

	const durationOptions = SUPPORT_DURATIONS.map((h) => ({
		value: String(h),
		label: durationText(h)
	}));
</script>

<div class="space-y-3">
	<p class="text-meta text-ink-mute">
		Look inside {ticket.storeName} read-only, after the owner approves. Never payment keys, staff or domain,
		and every page you open is logged for them.
	</p>

	{#each rows as r (r.id)}
		{@const own = r.platformUserId === meId}
		<div class="space-y-2 rounded-xl border border-line bg-surface p-3">
			<div class="flex flex-wrap items-center justify-between gap-2">
				<Badge tone={SUPPORT_STATUS_TONE[r.state]}>{SUPPORT_STATUS_LABEL[r.state]}</Badge>
				<span class="text-meta text-ink-mute">{durationText(r.durationHours)}</span>
			</div>
			<p class="text-meta text-ink-mute">
				{r.requestedBy}, {formatDateTime(r.createdAt)}
				{#if r.state === 'active' && r.expiresAt}
					· open until {formatDateTime(r.expiresAt)}{/if}
			</p>
			{#if r.declineReason}
				<p class="text-meta text-ink-soft">Owner: {r.declineReason}</p>
			{/if}
			{#if own && r.state === 'active'}
				<div class="flex flex-wrap gap-2">
					<!-- Plain post in a new tab: the server redirects to the store's host. -->
					<form method="POST" action="?/openStore" target="_blank">
						<input type="hidden" name="requestId" value={r.id} />
						<Button type="submit" size="sm" icon="visibility">Open store (read-only)</Button>
					</form>
					<Button
						size="sm"
						variant="secondary"
						icon="more_time"
						onclick={() => {
							extending = extending === r.id ? null : r.id;
						}}
					>
						Add time
					</Button>
					<form method="POST" action="?/endAndResolve" use:enhance={submit('endres' + r.id)}>
						<input type="hidden" name="ticketId" value={ticket.id} />
						<Button
							type="submit"
							size="sm"
							variant="ghost"
							icon="task_alt"
							loading={busy === 'endres' + r.id}
						>
							End access
						</Button>
					</form>
				</div>
				<p class="text-meta text-ink-mute">
					End access when the problem is fixed: the ticket is resolved for both sides and the
					merchant is emailed their problem and that it is fixed.
				</p>
				{#if extending === r.id}
					<form
						method="POST"
						action="?/extendAccess"
						class="space-y-2 border-t border-line pt-3"
						use:enhance={submit('extend' + r.id, () => (extending = null))}
					>
						<input type="hidden" name="requestId" value={r.id} />
						<SelectField label="Add" name="hours" value="1" options={durationOptions} />
						<p class="text-meta text-ink-mute">
							Starts now without asking the owner again. They are emailed the new end time and can
							end access at any time.
						</p>
						<Button type="submit" size="sm" icon="more_time" loading={busy === 'extend' + r.id}>
							Add time and email owner
						</Button>
					</form>
				{/if}
			{:else if own && r.state === 'pending'}
				<form method="POST" action="?/cancelAccess" use:enhance={submit('cancel' + r.id)}>
					<input type="hidden" name="requestId" value={r.id} />
					<Button type="submit" size="sm" variant="ghost" loading={busy === 'cancel' + r.id}>
						Withdraw request
					</Button>
				</form>
			{/if}
		</div>
	{/each}

	{#if !hasOpen}
		{#if asking}
			<form
				method="POST"
				action="?/requestAccess"
				class="space-y-3"
				use:enhance={submit('access', () => (asking = false))}
			>
				<input type="hidden" name="ticketId" value={ticket.id} />
				<TextareaField
					label="Reason the owner sees"
					name="reason"
					rows={3}
					maxlength={REASON_MAX}
					value={values.reason}
					error={errors.reason}
				/>
				<SelectField
					label="For how long"
					name="durationHours"
					value={values.durationHours}
					options={durationOptions}
					error={errors.durationHours}
				/>
				<div class="flex gap-2">
					<Button type="submit" size="sm" icon="send" loading={busy === 'access'}>
						Ask the owner
					</Button>
					<Button type="button" size="sm" variant="ghost" onclick={() => (asking = false)}>
						Cancel
					</Button>
				</div>
			</form>
		{:else}
			<Button variant="secondary" icon="admin_panel_settings" onclick={() => (asking = true)}>
				Ask for support access
			</Button>
		{/if}
	{/if}
</div>
