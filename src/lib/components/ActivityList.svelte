<script lang="ts">
	import Icon from './Icon.svelte';
	import { ACTOR_LABEL, activityLabel } from '$lib/activity';
	import { formatDateTime, relativeTime } from '$lib/format';

	type Entry = {
		id: number;
		action: string;
		actorType: string;
		actorName: string | null;
		storeId: string | null;
		storeName: string | null;
		deletedStoreName?: string | null;
		createdAt: Date;
	};

	/** Audit log entries as a quiet timeline. `showStore` adds a link to each entry's store. */
	let {
		entries,
		now,
		showStore = true
	}: { entries: Entry[]; now: number; showStore?: boolean } = $props();
</script>

<ol class="divide-y divide-line">
	{#each entries as e (e.id)}
		{@const label = activityLabel(e.action)}
		<li class="flex items-start gap-3 px-5 py-3.5 sm:px-6">
			<span
				class="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg bg-surface-2 text-ink-mute"
				aria-hidden="true"
			>
				<Icon name={label.icon} size={16} />
			</span>
			<div class="min-w-0 flex-1">
				<p class="text-ui text-ink-soft">
					<span class="font-semibold text-ink">{e.actorName ?? ACTOR_LABEL[e.actorType]}</span>
					<span class="text-ink-mute">· {ACTOR_LABEL[e.actorType]}</span>
				</p>
				<p class="text-ui text-ink-soft">
					{label.text}{#if showStore && e.storeId && e.storeName}
						<span class="text-ink-mute"> · </span><a
							href="/stores/{e.storeId}"
							class="link-underline font-medium text-brand-strong"
						>
							{e.storeName}
						</a>{:else if showStore && e.deletedStoreName}
						<span class="text-ink-mute"> · </span><span class="font-medium text-ink">
							{e.deletedStoreName}
						</span>{/if}
				</p>
			</div>
			<time
				class="shrink-0 font-mono text-[11.5px] text-ink-mute tabular-nums"
				datetime={new Date(e.createdAt).toISOString()}
				title={formatDateTime(e.createdAt)}
			>
				{relativeTime(e.createdAt, now)}
			</time>
		</li>
	{/each}
</ol>
