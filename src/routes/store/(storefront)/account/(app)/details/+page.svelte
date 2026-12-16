<script lang="ts">
	import { enhance } from '$app/forms';
	import Alert from '$lib/components/Alert.svelte';
	import Notify from '$lib/components/Notify.svelte';
	import Button from '$lib/components/Button.svelte';
	import TextField from '$lib/components/TextField.svelte';

	let { data, form } = $props();
</script>

<svelte:head><title>Your details · {data.store.name}</title></svelte:head>

<div class="space-y-6">
	<section class="rounded-2xl border border-line bg-surface p-5 shadow-sm sm:p-6">
		<h2 class="font-semibold text-ink">Name and mobile</h2>
		<p class="mt-1 text-sm text-ink-mute">Used to fill in checkout for you.</p>
		<!-- Not reset after saving: that would empty the fields it just saved. -->
		<form
			method="POST"
			action="?/profile"
			use:enhance={() =>
				({ update }) =>
					update({ reset: false })}
			class="mt-4 grid max-w-lg gap-4"
		>
			{#if form && 'profileError' in form}<Alert tone="danger">{form.profileError}</Alert>{/if}
			<Notify on={form} message={form && 'profileSaved' in form && 'Your details are saved.'} />
			<TextField label="Name" name="name" autocomplete="name" required value={data.me.name} />
			<TextField
				label="Mobile number"
				name="phone"
				type="tel"
				autocomplete="tel-national"
				value={data.me.phone ?? ''}
			/>
			<TextField
				label="Email"
				name="email_shown"
				type="email"
				value={data.me.email}
				disabled
				hint="Your sign-in email cannot be changed here."
			/>
			<div><Button type="submit">Save</Button></div>
		</form>
	</section>

	<section class="rounded-2xl border border-line bg-surface p-5 shadow-sm sm:p-6">
		<h2 class="font-semibold text-ink">Password</h2>
		<p class="mt-1 text-sm text-ink-mute">
			Changing it signs you out everywhere else, on other phones and computers.
		</p>
		<form method="POST" action="?/password" use:enhance class="mt-4 grid max-w-lg gap-4">
			{#if form && 'passwordError' in form}<Alert tone="danger">{form.passwordError}</Alert>{/if}
			<Notify
				on={form}
				message={form &&
					'passwordSaved' in form &&
					'Password changed. Other devices have been signed out.'}
			/>
			<TextField
				label="Current password"
				name="current"
				type="password"
				autocomplete="current-password"
				required
			/>
			<TextField
				label="New password"
				name="password"
				type="password"
				autocomplete="new-password"
				minlength={10}
				required
				hint="At least 10 characters."
			/>
			<TextField
				label="New password again"
				name="confirm"
				type="password"
				autocomplete="new-password"
				required
			/>
			<div><Button type="submit">Change password</Button></div>
		</form>
	</section>
</div>
