<script lang="ts">
	import { enhance } from '$app/forms';
	import Alert from '$lib/components/Alert.svelte';
	import Notify from '$lib/components/Notify.svelte';
	import Badge from '$lib/components/Badge.svelte';
	import Button from '$lib/components/Button.svelte';
	import PageHeader from '$lib/components/PageHeader.svelte';
	import SelectField from '$lib/components/SelectField.svelte';
	import TextField from '$lib/components/TextField.svelte';
	import { relativeTime } from '$lib/format';
	import { ROLE_INFO, STAFF_ROLES, type StaffRole } from '$lib/identity/merchant-access';

	let { data, form } = $props();

	const errors = $derived<Record<string, string | undefined>>(
		form && 'errors' in form ? (form.errors as Record<string, string>) : {}
	);
	const values = $derived(form && 'values' in form ? form.values : null);
	const staff = $derived(data.team.filter((m) => !m.isOwner && m.status !== 'disabled'));
	const roleOptions = STAFF_ROLES.map((r) => ({ value: r, label: ROLE_INFO[r].label }));

	let busy = $state<string | null>(null);
	let inviteKey = $state(0);

	const notice = $derived.by(() => {
		if (!form || !('done' in form)) return null;
		const mail =
			form.delivery === 'failed'
				? ' The email could not be sent: use Resend invite to try again.'
				: form.delivery === 'saved'
					? ' (Local dev: the email was saved to the .mail folder.)'
					: '';
		const who = data.team.find((m) => m.id === ('memberId' in form ? form.memberId : ''));
		switch (form.done) {
			case 'invited':
				return `Invite sent to ${'invitedName' in form ? form.invitedName : 'them'}.${mail}`;
			case 'resent':
				return `A new invite was sent to ${who?.name ?? 'them'}. The old link no longer works.${mail}`;
			case 'role':
				return who?.access
					? `${who.name} is now ${ROLE_INFO[who.access].label}. This applies straight away.`
					: 'Role updated. This applies straight away.';
			case 'disabled':
				return `${who?.name ?? 'This person'} can no longer sign in and has been signed out.`;
			case 'enabled':
				return who?.status === 'invited'
					? `${who.name} has been sent a new invite.${mail}`
					: `${who?.name ?? 'This person'} can sign in again.`;
		}
		return null;
	});

	const mailFailed = $derived(!!form && 'delivery' in form && form.delivery === 'failed');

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

<svelte:head><title>Staff · {data.store.name}</title></svelte:head>

<div class="mx-auto max-w-4xl space-y-6">
	<PageHeader
		title="Staff"
		description="Give the people who help run your store their own sign-in. Each person sees only what their role allows."
	/>

	<!-- A failed email needs doing something about, so that one stays on the page. -->
	<Notify on={form} message={mailFailed ? null : notice} />
	{#if notice && mailFailed}
		<Alert tone="warning">{notice}</Alert>
	{:else if form && 'message' in form && form.message}
		<Alert tone="danger">{form.message}</Alert>
	{/if}

	<!-- Team -->
	<section class="card overflow-hidden">
		<div class="flex flex-wrap items-baseline justify-between gap-2 p-5 sm:p-6">
			<div>
				<h2 class="section-title">Your team</h2>
				<p class="section-sub">{staff.length} of {data.maxStaff} staff accounts in use</p>
			</div>
		</div>
		<ul class="divide-y divide-line border-t border-line">
			{#each data.team as m (m.id)}
				<li class="flex flex-wrap items-center gap-x-4 gap-y-3 px-5 py-4 sm:px-6">
					<div class="min-w-0 flex-1">
						<p class="flex flex-wrap items-center gap-2 text-ui font-semibold text-ink">
							<span class="truncate">{m.name}</span>
							{#if m.status === 'invited'}
								<Badge tone="warning">{m.inviteOpen ? 'Invited' : 'Invite expired'}</Badge>
							{:else if m.status === 'disabled'}
								<Badge tone="neutral">No access</Badge>
							{/if}
						</p>
						<p class="truncate text-xs text-ink-mute">{m.email}</p>
						<p class="mt-0.5 text-xs text-ink-mute">
							{#if m.status === 'active'}
								{m.lastLoginAt
									? `Last signed in ${relativeTime(m.lastLoginAt, data.now)}`
									: 'Has not signed in yet'}
							{:else if m.status === 'invited'}
								Added {relativeTime(m.createdAt, data.now)}
							{/if}
						</p>
					</div>

					{#if m.isOwner}
						<div class="text-right">
							<Badge tone="info" dot={false}>Owner</Badge>
						</div>
					{:else}
						<div class="flex flex-wrap items-center gap-2">
							{#if m.status !== 'disabled'}
								<form
									method="POST"
									action="?/role"
									class="flex items-center gap-2"
									use:enhance={submitting(`role-${m.id}`)}
								>
									<input type="hidden" name="memberId" value={m.id} />
									<label class="sr-only" for="role-{m.id}">Role for {m.name}</label>
									<select
										id="role-{m.id}"
										name="role"
										class="h-8 rounded-lg border border-line-2 bg-surface py-0 pr-8 pl-2.5 text-ui text-ink focus:border-brand focus:ring-0"
										value={m.access ?? ''}
										onchange={(e) => e.currentTarget.form?.requestSubmit()}
										disabled={busy === `role-${m.id}`}
									>
										{#if !m.access}<option value="" disabled>Choose a role</option>{/if}
										{#each STAFF_ROLES as r (r)}
											<option value={r}>{ROLE_INFO[r as StaffRole].label}</option>
										{/each}
									</select>
									<noscript>
										<Button type="submit" size="sm" variant="secondary">Save</Button>
									</noscript>
								</form>
							{:else if m.access}
								<span class="text-xs text-ink-mute">Was {ROLE_INFO[m.access].label}</span>
							{/if}

							{#if m.status === 'invited'}
								<form method="POST" action="?/resend" use:enhance={submitting(`resend-${m.id}`)}>
									<input type="hidden" name="memberId" value={m.id} />
									<Button
										type="submit"
										size="sm"
										variant="ghost"
										icon="forward_to_inbox"
										loading={busy === `resend-${m.id}`}
									>
										Resend invite
									</Button>
								</form>
							{/if}

							{#if m.status === 'disabled'}
								<form method="POST" action="?/enable" use:enhance={submitting(`enable-${m.id}`)}>
									<input type="hidden" name="memberId" value={m.id} />
									<Button
										type="submit"
										size="sm"
										variant="secondary"
										loading={busy === `enable-${m.id}`}
									>
										Restore access
									</Button>
								</form>
							{:else}
								<form
									method="POST"
									action="?/disable"
									use:enhance={(e) => {
										if (!confirm(`Remove ${m.name}'s access? They are signed out at once.`)) {
											e.cancel();
											return;
										}
										return submitting(`disable-${m.id}`)();
									}}
								>
									<input type="hidden" name="memberId" value={m.id} />
									<Button
										type="submit"
										size="sm"
										variant="ghost"
										loading={busy === `disable-${m.id}`}
									>
										Remove access
									</Button>
								</form>
							{/if}
						</div>
					{/if}
				</li>
			{/each}
		</ul>
	</section>

	<!-- Invite -->
	<section class="card p-5 sm:p-6">
		<h2 class="section-title">Invite someone</h2>
		<p class="section-sub">
			They get an email with a link to choose a password. The link works once and lasts 7 days.
		</p>

		{#key inviteKey}
			<form
				method="POST"
				action="?/invite"
				class="mt-5 grid gap-4 sm:grid-cols-2"
				use:enhance={() => {
					busy = 'invite';
					return async ({ result, update }) => {
						await update({ reset: false });
						if (result.type === 'success') inviteKey++;
						busy = null;
					};
				}}
			>
				<TextField
					label="Name"
					name="name"
					autocomplete="off"
					value={values?.name ?? ''}
					error={errors.name}
					required
				/>
				<TextField
					label="Email"
					name="email"
					type="email"
					autocomplete="off"
					value={values?.email ?? ''}
					error={errors.email}
					required
				/>
				<div class="sm:col-span-2">
					<SelectField
						label="Role"
						name="role"
						options={roleOptions}
						value={values?.role ?? 'orders'}
						error={errors.role}
					/>
				</div>
				<div class="sm:col-span-2">
					<Button type="submit" icon="person_add" loading={busy === 'invite'}>Send invite</Button>
				</div>
			</form>
		{/key}
	</section>

	<!-- Roles -->
	<section class="card p-5 sm:p-6">
		<h2 class="section-title">What each role can do</h2>
		<dl class="mt-4 divide-y divide-line">
			{#each ['owner', ...STAFF_ROLES] as const as r (r)}
				<div class="grid gap-1 py-3 sm:grid-cols-[8rem_1fr]">
					<dt class="text-ui font-semibold text-ink">{ROLE_INFO[r].label}</dt>
					<dd class="text-ui text-ink-soft">{ROLE_INFO[r].summary}</dd>
				</div>
			{/each}
		</dl>
		<p class="mt-2 text-xs text-ink-mute">
			Changes apply straight away, even for someone who is signed in.
		</p>
	</section>
</div>
