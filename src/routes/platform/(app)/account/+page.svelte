<script lang="ts">
	import { enhance } from '$app/forms';
	import PageHeader from '$lib/components/PageHeader.svelte';
	import TextField from '$lib/components/TextField.svelte';
	import Button from '$lib/components/Button.svelte';
	import Badge from '$lib/components/Badge.svelte';
	import Alert from '$lib/components/Alert.svelte';
	import Icon from '$lib/components/Icon.svelte';
	import { formatDate, formatDateTime, relativeTime } from '$lib/format';
	import BillingSettings from './BillingSettings.svelte';

	let { data, form } = $props();

	let busy = $state<string | null>(null);
	const submit =
		(name: string, reset = true) =>
		() => {
			busy = name;
			return async ({ update }: { update: (o?: { reset?: boolean }) => Promise<void> }) => {
				await update({ reset });
				busy = null;
			};
		};

	const errors = $derived(
		form?.form === 'password' && 'errors' in form
			? (form.errors as Record<string, string>)
			: undefined
	);

	const others = $derived(data.sessions.filter((s) => !s.current).length);
</script>

<svelte:head><title>Your account · Sympho Admin</title></svelte:head>

<div class="space-y-8">
	<PageHeader
		title="Your account"
		description="SymphoKart's billing details, your name, password, two-step login and devices."
	/>

	<BillingSettings
		settings={data.billing}
		missing={data.billingMissing}
		form={form?.form === 'billing' ? form : null}
	/>

	<div class="grid gap-6 lg:grid-cols-2">
		<!-- Profile -->
		<section class="card p-5 sm:p-6">
			<h2 class="section-title">Profile</h2>
			<p class="section-sub">Shown to the team in the activity log.</p>
			<form
				method="POST"
				action="?/profile"
				use:enhance={submit('profile', false)}
				class="mt-5 flex flex-col gap-4"
			>
				{#if form?.form === 'profile' && form.message}
					<Alert tone="success">{form.message}</Alert>
				{/if}
				<TextField
					label="Full name"
					name="name"
					autocomplete="name"
					required
					value={form?.form === 'profile' && 'name' in form ? form.name : data.account?.name}
					error={form?.form === 'profile' && 'error' in form ? form.error : null}
				/>
				<TextField
					label="Work email"
					name="email"
					value={data.account?.email ?? ''}
					readonly
					hint="Ask an owner to change your email."
				/>
				<dl class="grid grid-cols-2 gap-3 text-ui">
					<div>
						<dt class="text-ink-mute">Role</dt>
						<dd class="mt-0.5 font-medium text-ink capitalize">{data.account?.role}</dd>
					</div>
					<div>
						<dt class="text-ink-mute">Member since</dt>
						<dd class="mt-0.5 font-medium text-ink tabular-nums">
							{formatDate(data.account?.createdAt)}
						</dd>
					</div>
				</dl>
				<div>
					<Button type="submit" loading={busy === 'profile'}>Save name</Button>
				</div>
			</form>
		</section>

		<!-- Password -->
		<section class="card p-5 sm:p-6">
			<h2 class="section-title">Password</h2>
			<p class="section-sub">Changing it signs you out on every other device.</p>
			<form
				method="POST"
				action="?/password"
				use:enhance={submit('password')}
				class="mt-5 flex flex-col gap-4"
			>
				{#if form?.form === 'password' && 'message' in form}
					<Alert tone="success">{form.message}</Alert>
				{:else if form?.form === 'password' && 'error' in form}
					<Alert tone="danger">{form.error}</Alert>
				{/if}
				<input type="hidden" name="username" autocomplete="username" value={data.account?.email} />
				<TextField
					label="Current password"
					name="current"
					type="password"
					autocomplete="current-password"
					required
					error={errors?.current}
				/>
				<TextField
					label="New password"
					name="password"
					type="password"
					autocomplete="new-password"
					required
					minlength={10}
					hint="At least 10 characters."
					error={errors?.password}
				/>
				<TextField
					label="Repeat new password"
					name="confirm"
					type="password"
					autocomplete="new-password"
					required
					error={errors?.confirm}
				/>
				<div>
					<Button type="submit" loading={busy === 'password'}>Change password</Button>
				</div>
			</form>
		</section>
	</div>

	<!-- Two-step login -->
	<section class="card flex flex-wrap items-center justify-between gap-5 p-5 sm:p-6">
		<div class="flex min-w-0 items-start gap-3">
			<span
				class="grid size-9 shrink-0 place-items-center rounded-lg {data.twoStep.enabledAt
					? 'bg-brand-soft text-brand-ink'
					: 'bg-surface-2 text-ink-mute'}"
			>
				<Icon name={data.twoStep.enabledAt ? 'verified_user' : 'shield'} size={20} />
			</span>
			<div class="min-w-0">
				<div class="flex flex-wrap items-center gap-2">
					<h2 class="section-title">Two-step login</h2>
					{#if data.twoStep.enabledAt}
						<Badge tone="success" dot>On</Badge>
					{:else}
						<Badge tone="warning" dot>Off</Badge>
					{/if}
				</div>
				<p class="section-sub max-w-xl">
					{#if data.twoStep.enabledAt}
						On since {formatDate(data.twoStep.enabledAt)}. {data.twoStep.backupCodesLeft} of 10 backup
						codes left.
					{:else}
						Ask for a code from your phone after your password, so a leaked password alone is not
						enough to get into Sympho Admin.
					{/if}
				</p>
			</div>
		</div>
		<Button
			href="/account/two-step"
			variant={data.twoStep.enabledAt ? 'secondary' : 'primary'}
			icon={data.twoStep.enabledAt ? 'tune' : 'add_moderator'}
		>
			{data.twoStep.enabledAt ? 'Manage' : 'Turn on'}
		</Button>
	</section>

	<!-- Sessions -->
	<section class="card overflow-hidden">
		<div class="flex flex-wrap items-center justify-between gap-4 px-5 py-4 sm:px-6">
			<div>
				<h2 class="section-title">Where you are signed in</h2>
				<p class="section-sub">
					A session ends after {data.idleHours} hours without use, or 30 days at most.
				</p>
			</div>
			{#if others > 0}
				<form method="POST" action="?/revokeOthers" use:enhance={submit('revokeOthers')}>
					<Button
						type="submit"
						variant="destructive"
						icon="logout"
						loading={busy === 'revokeOthers'}
					>
						Sign out of all other sessions
					</Button>
				</form>
			{/if}
		</div>
		{#if form?.form === 'sessions'}
			<div class="px-5 pb-4 sm:px-6">
				<Alert tone={'error' in form ? 'danger' : 'success'}>
					{'error' in form ? form.error : form.message}
				</Alert>
			</div>
		{/if}
		<div class="overflow-x-auto border-t border-line">
			<table class="w-full text-left">
				<thead>
					<tr class="bg-surface-2">
						{#each ['Device', 'IP address', 'Signed in', 'Last used', ''] as h, i (i)}
							<th
								scope="col"
								class="px-3.5 py-2.5 text-2xs font-semibold tracking-[0.05em] whitespace-nowrap text-ink-mute uppercase first:pl-5 sm:first:pl-6 {i >=
								2
									? 'text-right'
									: ''}"
							>
								{h}
							</th>
						{/each}
					</tr>
				</thead>
				<tbody class="divide-y divide-line">
					{#each data.sessions as s (s.id)}
						<tr class="text-ui text-ink-soft">
							<td class="px-3.5 py-3 pl-5 sm:pl-6">
								<div class="flex items-center gap-2.5">
									<Icon name={s.icon} size={18} class="text-ink-mute" />
									<span class="font-medium text-ink">{s.device}</span>
									{#if s.current}
										<Badge tone="success">This device</Badge>
									{/if}
								</div>
							</td>
							<td class="px-3.5 py-3 font-mono text-[11.5px]">{s.ip ?? '—'}</td>
							<td class="num px-3.5 py-3 whitespace-nowrap">{formatDateTime(s.createdAt)}</td>
							<td class="num px-3.5 py-3 font-mono text-[11.5px] whitespace-nowrap">
								{s.current ? 'now' : relativeTime(s.lastUsedAt, data.now)}
							</td>
							<td class="px-3.5 py-3 pr-5 text-right sm:pr-6">
								{#if !s.current}
									<form method="POST" action="?/revokeSession" use:enhance={submit(s.id)}>
										<input type="hidden" name="id" value={s.id} />
										<Button type="submit" size="sm" variant="secondary" loading={busy === s.id}>
											Sign out
										</Button>
									</form>
								{/if}
							</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	</section>
</div>
