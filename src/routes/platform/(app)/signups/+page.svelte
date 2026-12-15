<script lang="ts">
	import PlannedPage from '$lib/components/PlannedPage.svelte';
	import { platformNav } from '$lib/navigation';
</script>

<!-- Planned for a later phase. Replace with the real page when that phase starts. -->
<PlannedPage
	nav={platformNav}
	href="/signups"
	module="Tenant · Platform Ops (CRM)"
	description="Merchants who asked for a store on symphokart.com, waiting for the team to review them."
	points={[
		'See each request with the business name, contact, GSTIN and the store address they want.',
		'Approve a request to create the store and email the owner an invite, the same flow as Onboard merchant.',
		'Reject a request, or ask for more information, with a reason the merchant can read.',
		'Follow each lead from first contact to a live store.'
	]}
	rules={['Reserved names (admin, www, api…) can never become a store address.']}
/>
