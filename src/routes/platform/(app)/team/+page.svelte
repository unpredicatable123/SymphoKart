<script lang="ts">
	import PlannedPage from '$lib/components/PlannedPage.svelte';
	import { platformNav } from '$lib/navigation';
</script>

<!-- Planned for a later phase. Replace with the real page when that phase starts. -->
<PlannedPage
	nav={platformNav}
	href="/team"
	module="Identity"
	description="The SymphoKart staff who can sign in to Sympho Admin."
	points={[
		'Invite staff to Sympho Admin by email.',
		'Give each person a role, such as owner, admin, support or billing, that shows only what they need.',
		'Disable an account straight away, ending all of its sessions.'
	]}
	rules={[
		'Sympho Admin accounts are separate from merchant and customer accounts and can never sign in to a store (core rule 3).'
	]}
/>
