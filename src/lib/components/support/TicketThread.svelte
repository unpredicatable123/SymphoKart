<script lang="ts">
	import { formatDateTime } from '$lib/format';

	/** A ticket's conversation, oldest first. `mine` is the side the viewer is on. */
	let {
		messages,
		mine
	}: {
		messages: {
			id: string;
			authorType: 'merchant' | 'platform';
			authorName: string | null;
			body: string;
			createdAt: Date | string;
		}[];
		mine: 'merchant' | 'platform';
	} = $props();
</script>

<ol class="space-y-3">
	{#each messages as m (m.id)}
		{@const own = m.authorType === mine}
		<li class="flex {own ? 'justify-end' : 'justify-start'}">
			<article
				class="max-w-[85%] rounded-2xl border px-4 py-3 {own
					? 'border-brand/25 bg-brand-soft'
					: 'border-line bg-surface'}"
			>
				<header class="mb-1 flex flex-wrap items-baseline gap-x-2 text-meta">
					<span class="font-semibold text-ink">
						{m.authorName ?? 'Someone'}{m.authorType === 'platform' ? ' · SymphoKart' : ''}
					</span>
					<time class="text-ink-mute" datetime={new Date(m.createdAt).toISOString()}>
						{formatDateTime(m.createdAt)}
					</time>
				</header>
				<p class="text-ui whitespace-pre-line text-ink-soft">{m.body}</p>
			</article>
		</li>
	{/each}
</ol>
