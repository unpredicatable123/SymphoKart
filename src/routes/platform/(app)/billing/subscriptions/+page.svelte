<script lang="ts">
	import PlannedPage from '$lib/components/PlannedPage.svelte';
	import { platformNav } from '$lib/navigation';
</script>

<!-- Planned for a later phase. Replace with the real page when that phase starts. -->
<PlannedPage
	nav={platformNav}
	href="/billing/subscriptions"
	module="Billing"
	description="Each store’s SymphoKart plan, trial and renewal."
	points={[
		'See every store’s plan, trial end date and next renewal.',
		'Start a trial, change a plan, pause or cancel a subscription.',
		'Find stores whose renewal failed and remind them.',
		'Keep a history of every plan change per store.'
	]}
	rules={[
		'This is SymphoKart billing its merchants. It never touches customer payments, which go straight to each merchant’s own gateway.'
	]}
/>
