<script lang="ts">
	import PlannedPage from '$lib/components/PlannedPage.svelte';
	import { platformNav } from '$lib/navigation';
</script>

<!-- Planned for a later phase. Replace with the real page when that phase starts. -->
<PlannedPage
	nav={platformNav}
	href="/support/tickets"
	module="Platform Ops · Communication"
	description="Questions and problems raised by merchants."
	points={[
		'Merchants raise tickets from their admin; the team replies here.',
		'Assign, prioritise and close tickets.',
		'Link a ticket to a support access request when the team needs to look inside the store.'
	]}
	rules={['A ticket shows only what the merchant chose to share in it.']}
/>
