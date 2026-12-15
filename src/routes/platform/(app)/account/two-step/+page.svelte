<script lang="ts">
	import { enhance } from '$app/forms';
	import PageHeader from '$lib/components/PageHeader.svelte';
	import TextField from '$lib/components/TextField.svelte';
	import Button from '$lib/components/Button.svelte';
	import Badge from '$lib/components/Badge.svelte';
	import Alert from '$lib/components/Alert.svelte';
	import Icon from '$lib/components/Icon.svelte';
	import { formatDate } from '$lib/format';

	let { data, form } = $props();

	let busy = $state<string | null>(null);
	let copied = $state(false);
	let danger = $state<'disable' | 'regenerate' | null>(null);

	const submit = (name: string) => () => {
		busy = name;
		return async ({ update }: { update: () => Promise<void> }) => {
			await update();
			busy = null;
			danger = null;
		};
	};

	const codes = $derived(form && 'backupCodes' in form ? form.backupCodes : null);

	async function copyCodes() {
		if (!codes) return;
		await navigator.clipboard.writeText(codes.join('\n'));
		copied = true;
		setTimeout(() => (copied = false), 2000);
	}

	function downloadCodes() {
		if (!codes) return;
		const text = [
			'SymphoKart Admin: two-step login backup codes',
			`Account: ${data.user.email}`,
			'Each code works once. Keep them somewhere safe.',
			'',
			...codes
		].join('\n');
		const url = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
		const a = Object.assign(document.createElement('a'), {
			href: url,
			download: 'symphokart-admin-backup-codes.txt'
		});
		a.click();
		URL.revokeObjectURL(url);
	}
</script>

<svelte:head><title>Two-step login · Sympho Admin</title></svelte:head>

<div class="mx-auto max-w-3xl space-y-8">
	<a
		href="/account"
		class="inline-flex items-center gap-1 text-xs font-semibold text-ink-mute hover:text-ink"
	>
		<Icon name="arrow_back" size={16} /> Your account
	</a>

	<PageHeader
		title="Two-step login"
		description="After your password, Sympho Admin asks for a 6-digit code from an app on your phone."
	/>

	{#if form && 'error' in form && form.error}
		<Alert tone="danger">{form.error}</Alert>
	{:else if form && 'message' in form && form.message}
		<Alert tone="success">{form.message}</Alert>
	{/if}

	{#if data.keyMissing}
		<Alert tone="warning">
			Two-step login needs <code>ENCRYPTION_KEY</code> set on the server, to keep the app secret encrypted.
			Add a 32-byte random key (base64) to the environment, then restart the server.
		</Alert>
	{:else if codes}
		<!-- Backup codes, shown once -->
		<section class="card p-5 sm:p-6">
			{#if form && 'enabled' in form && form.enabled}
				<div class="mb-4"><Badge tone="success">Two-step login is on</Badge></div>
			{/if}
			<h2 class="section-title">Save your backup codes</h2>
			<p class="section-sub max-w-xl">
				If you lose your phone, each code gets you in once. This is the only time they are shown;
				any earlier codes no longer work.
			</p>
			<ol
				class="mt-5 grid grid-cols-2 gap-2 rounded-xl border border-line bg-surface-2 p-4 font-mono text-sm text-ink sm:grid-cols-5"
			>
				{#each codes as code (code)}
					<li class="tabular-nums">{code}</li>
				{/each}
			</ol>
			<div class="mt-5 flex flex-wrap gap-2">
				<Button variant="secondary" icon={copied ? 'check' : 'content_copy'} onclick={copyCodes}>
					{copied ? 'Copied' : 'Copy'}
				</Button>
				<Button variant="secondary" icon="download" onclick={downloadCodes}>Download</Button>
				<Button href="/account" class="ml-auto">I have saved them</Button>
			</div>
		</section>
	{:else if data.status?.enabledAt}
		<!-- On -->
		<section class="card p-5 sm:p-6">
			<div class="flex flex-wrap items-center gap-2">
				<h2 class="section-title">Status</h2>
				<Badge tone="success">On</Badge>
			</div>
			<p class="section-sub">
				On since {formatDate(data.status.enabledAt)}. {data.status.backupCodesLeft} of 10 backup codes
				left.
			</p>
			{#if data.status.backupCodesLeft <= 3}
				<div class="mt-4">
					<Alert tone="warning">You are running out of backup codes. Make new ones below.</Alert>
				</div>
			{/if}
		</section>

		<section class="card p-5 sm:p-6">
			<h2 class="section-title">Backup codes</h2>
			<p class="section-sub">Make a new set of 10. The old codes stop working.</p>
			{#if danger === 'regenerate'}
				<form
					method="POST"
					action="?/regenerate"
					use:enhance={submit('regenerate')}
					class="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end"
				>
					<div class="flex-1">
						<TextField
							label="Confirm with your password"
							name="password"
							type="password"
							autocomplete="current-password"
							required
						/>
					</div>
					<Button variant="secondary" onclick={() => (danger = null)}>Cancel</Button>
					<Button type="submit" loading={busy === 'regenerate'}>Make new codes</Button>
				</form>
			{:else}
				<Button variant="secondary" icon="key" class="mt-4" onclick={() => (danger = 'regenerate')}>
					Make new backup codes
				</Button>
			{/if}
		</section>

		<section class="card p-5 sm:p-6">
			<h2 class="section-title">Turn off two-step login</h2>
			<p class="section-sub">Your password alone will sign you in again. Not recommended.</p>
			{#if danger === 'disable'}
				<form
					method="POST"
					action="?/disable"
					use:enhance={submit('disable')}
					class="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end"
				>
					<div class="flex-1">
						<TextField
							label="Confirm with your password"
							name="password"
							type="password"
							autocomplete="current-password"
							required
						/>
					</div>
					<Button variant="secondary" onclick={() => (danger = null)}>Keep it on</Button>
					<Button type="submit" variant="destructive" loading={busy === 'disable'}>Turn off</Button>
				</form>
			{:else}
				<Button
					variant="destructive"
					icon="remove_moderator"
					class="mt-4"
					onclick={() => (danger = 'disable')}
				>
					Turn off two-step login
				</Button>
			{/if}
		</section>
	{:else if data.setup}
		<!-- Setting up -->
		<section class="card p-5 sm:p-6">
			<h2 class="section-title">1. Scan this code with your authenticator app</h2>
			<p class="section-sub">
				Google Authenticator, Microsoft Authenticator, 1Password or any app that shows 6-digit
				codes.
			</p>
			<div class="mt-5 flex flex-wrap items-center gap-6">
				<!-- QR plate stays white in dark mode so phones can read it (design.md §2.1). -->
				<div class="size-44 shrink-0 rounded-xl border border-line bg-paper p-3 text-paper-ink">
					<!-- eslint-disable-next-line svelte/no-at-html-tags -- SVG generated on our server -->
					{@html data.setup.qrSvg}
				</div>
				<div class="min-w-0 flex-1 space-y-1.5">
					<p class="text-ui text-ink-mute">Can't scan? Type this key into the app instead:</p>
					<p class="font-mono text-sm tracking-wide break-all text-ink select-all">
						{data.setup.secret}
					</p>
					<p class="text-xs text-ink-mute">Time-based, 6 digits, every 30 seconds.</p>
				</div>
			</div>
		</section>

		<section class="card p-5 sm:p-6">
			<h2 class="section-title">2. Enter the code the app shows</h2>
			<form
				method="POST"
				action="?/confirm"
				use:enhance={submit('confirm')}
				class="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end"
			>
				<div class="flex-1">
					<TextField
						label="6-digit code"
						name="code"
						required
						autocomplete="one-time-code"
						inputmode="numeric"
						maxlength={7}
						placeholder="123 456"
						class="font-mono tracking-[0.18em]"
					/>
				</div>
				<Button type="submit" loading={busy === 'confirm'} icon="verified_user">
					Turn on two-step login
				</Button>
			</form>
			<form method="POST" action="?/start" use:enhance={submit('start')} class="mt-4">
				<button type="submit" class="link-underline text-ui font-medium text-ink-mute">
					Start again with a new key
				</button>
			</form>
		</section>
	{:else}
		<!-- Off -->
		<section class="card p-5 sm:p-6">
			<div class="flex flex-wrap items-center gap-2">
				<h2 class="section-title">Status</h2>
				<Badge tone="warning">Off</Badge>
			</div>
			<ul class="mt-4 space-y-2.5 text-ui text-ink-soft">
				<li class="flex gap-2.5">
					<Icon name="smartphone" size={18} class="mt-px text-brand-strong" />
					You need an authenticator app on your phone.
				</li>
				<li class="flex gap-2.5">
					<Icon name="key" size={18} class="mt-px text-brand-strong" />
					You will get 10 backup codes in case you lose the phone.
				</li>
				<li class="flex gap-2.5">
					<Icon name="shield_person" size={18} class="mt-px text-brand-strong" />
					Sympho Admin sees every store, so this is worth the extra few seconds.
				</li>
			</ul>
			<form method="POST" action="?/start" use:enhance={submit('start')} class="mt-5">
				<Button type="submit" icon="add_moderator" loading={busy === 'start'}>
					Set up two-step login
				</Button>
			</form>
		</section>
	{/if}
</div>

<style>
	div :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}
</style>
