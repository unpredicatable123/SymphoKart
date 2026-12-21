<script lang="ts">
	import { enhance } from '$app/forms';
	import AuthShell from '$lib/components/AuthShell.svelte';
	import Button from '$lib/components/Button.svelte';
	import Alert from '$lib/components/Alert.svelte';
	import TextareaField from '$lib/components/TextareaField.svelte';
	import { formatDateTime } from '$lib/format';
	import { durationText } from '$lib/support-access';

	let { data, form } = $props();

	// svelte-ignore state_referenced_locally
	let answer = $state<'approve' | 'decline'>(data.answer as 'approve' | 'decline');
	let busy = $state(false);
	const submit = () => {
		busy = true;
		return async ({ update }: { update: (o?: { reset?: boolean }) => Promise<void> }) => {
			await update({ reset: false });
			busy = false;
		};
	};

	const r = $derived(data.request);
	const adminUrl = $derived(r?.ticketId ? `/admin/help/${r.ticketId}` : '/admin/settings/support');
</script>

<svelte:head>
	<title>Support access · {data.storeName}</title>
	<meta name="robots" content="noindex" />
</svelte:head>

{#if !r}
	<AuthShell
		eyebrow={data.storeName}
		title="This link does not work"
		subtitle="It may be from an older email, or the store has a new owner. Sign in to answer the request from your admin."
		logoSubtitle="Store admin"
	>
		<Button href="/admin/settings/support" size="lg" block>Sign in</Button>
	</AuthShell>
{:else if r.state === 'pending'}
	<AuthShell
		eyebrow={data.storeName}
		title={answer === 'approve' ? 'Approve support access?' : 'Decline support access?'}
		subtitle={answer === 'approve'
			? `${r.requestedBy} from SymphoKart can view your store read-only for ${durationText(r.durationHours)}, starting now.`
			: `${r.requestedBy} from SymphoKart will not be able to view your store.`}
		logoSubtitle="Store admin"
	>
		<div class="flex flex-col gap-4">
			{#if form?.error}
				<Alert tone="danger">{form.error}</Alert>
			{/if}
			<div class="card p-4 text-ui">
				<p class="text-meta text-ink-mute">Why they ask</p>
				<p class="mt-1 text-ink">{r.reason}</p>
			</div>

			{#if answer === 'approve'}
				<form method="POST" action="?/approve" use:enhance={submit}>
					<Button type="submit" size="lg" block icon="verified_user" loading={busy}>
						Approve access
					</Button>
				</form>
				<p class="text-meta text-ink-mute">
					Never your payment keys, staff or domain. Every page they open is recorded, and you can
					end access at any time from your admin.
				</p>
				<Button variant="ghost" onclick={() => (answer = 'decline')}>Decline instead</Button>
			{:else}
				<form method="POST" action="?/decline" class="flex flex-col gap-4" use:enhance={submit}>
					<TextareaField
						label="Reason (optional)"
						name="declineReason"
						rows={3}
						maxlength={300}
						hint="SymphoKart sees this."
					/>
					<Button type="submit" size="lg" block variant="destructive" loading={busy}>
						Decline
					</Button>
				</form>
				<Button variant="ghost" onclick={() => (answer = 'approve')}>Approve instead</Button>
			{/if}
		</div>
	</AuthShell>
{:else if r.state === 'active'}
	<AuthShell
		eyebrow={data.storeName}
		title="Access approved"
		subtitle={`${r.requestedBy} from SymphoKart can view your store read-only until ${formatDateTime(r.expiresAt)}. You can end access at any time from your admin.`}
		logoSubtitle="Store admin"
	>
		<Button href={adminUrl} size="lg" block variant="secondary">End access in your admin</Button>
	</AuthShell>
{:else if r.state === 'declined'}
	<AuthShell
		eyebrow={data.storeName}
		title="Request declined"
		subtitle="SymphoKart support cannot view your store. They can reply on the ticket if they need anything else."
		logoSubtitle="Store admin"
	>
		<Button href={adminUrl} size="lg" block variant="secondary">Open your admin</Button>
	</AuthShell>
{:else}
	<AuthShell
		eyebrow={data.storeName}
		title="This request is closed"
		subtitle={r.state === 'unanswered'
			? 'It was not answered within 3 days, so it lapsed. SymphoKart can ask again if they still need to.'
			: 'It was withdrawn, or the access has already ended.'}
		logoSubtitle="Store admin"
	>
		<Button href={adminUrl} size="lg" block variant="secondary">Open your admin</Button>
	</AuthShell>
{/if}
