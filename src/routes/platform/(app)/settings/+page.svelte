<script lang="ts">
	import PlannedPage from '$lib/components/PlannedPage.svelte';
	import { platformNav } from '$lib/navigation';
</script>

<!-- Planned for a later phase. Replace with the real page when that phase starts. -->
<PlannedPage
	nav={platformNav}
	href="/settings"
	module="Tenant"
	description="Platform-wide settings."
	points={[
		'See and extend the list of reserved store addresses.',
		'Set defaults such as trial length, invite expiry and the support access time limit.',
		'Set the sender name and address for platform emails.'
	]}
	rules={[]}
/>
