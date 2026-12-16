/**
 * Scroll-driven sections on symphokart.com. `scrollProgress` sets `--p` on a
 * section, 0 to 1, and the section's CSS turns that into movement. It eases
 * towards the scroll position, so a mouse wheel's steps come out smooth
 * without taking over scrolling itself.
 *
 * - `pin`: a tall section with a sticky stage. 0 when it pins, 1 when it lets go.
 * - `pass`: an ordinary section. 0 as it enters from below, 1 as it leaves.
 *
 * People who prefer reduced motion get no tracking: the CSS lays those
 * sections out plainly instead.
 */
type Options = { mode?: 'pin' | 'pass'; onprogress?: (p: number) => void };
type Tracked = { node: HTMLElement; mode: 'pin' | 'pass'; on?: (p: number) => void; p: number };

const tracked = new Set<Tracked>();
let frame = 0;

const clamp = (n: number) => Math.min(1, Math.max(0, n));

function target({ node, mode }: Tracked) {
	const r = node.getBoundingClientRect();
	const vh = window.innerHeight;
	return mode === 'pin'
		? clamp(-r.top / Math.max(1, r.height - vh))
		: clamp((vh - r.top) / (vh + r.height));
}

function apply(t: Tracked) {
	t.node.style.setProperty('--p', t.p.toFixed(4));
	t.on?.(t.p);
}

function tick() {
	frame = 0;
	let moving = false;
	// Measure everything first, then write, so the browser lays out once.
	const goals = [...tracked].map((t) => [t, target(t)] as const);
	for (const [t, goal] of goals) {
		const gap = goal - t.p;
		if (gap === 0) continue;
		if (Math.abs(gap) < 0.0005) t.p = goal;
		else {
			t.p += gap * 0.16;
			moving = true;
		}
		apply(t);
	}
	if (moving) wake();
}

function wake() {
	frame ||= requestAnimationFrame(tick);
}

export function scrollProgress(node: HTMLElement, { mode = 'pin', onprogress }: Options = {}) {
	if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
	const t: Tracked = { node, mode, on: onprogress, p: 0 };
	t.p = target(t);
	apply(t);
	if (!tracked.size) {
		addEventListener('scroll', wake, { passive: true });
		addEventListener('resize', wake);
	}
	tracked.add(t);
	return {
		destroy() {
			tracked.delete(t);
			if (tracked.size) return;
			removeEventListener('scroll', wake);
			removeEventListener('resize', wake);
			cancelAnimationFrame(frame);
			frame = 0;
		}
	};
}
