<script lang="ts">
	import PlannedPage from '$lib/components/PlannedPage.svelte';
	import { platformNav } from '$lib/navigation';
</script>

<!-- Planned for a later phase. Replace with the real page when that phase starts. -->
<PlannedPage
	nav={platformNav}
	href="/billing/plans"
	module="Billing"
	description="The subscription plans merchants can choose from."
	points={[
		'Create plans with a monthly price in INR.',
		'Set the trial length and plan limits, such as products, staff and custom domains.',
		'Retire a plan without changing stores already on it.'
	]}
	rules={['No commission on sales: every plan is a flat monthly subscription.']}
/>
