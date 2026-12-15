/**
 * The clock behind every theme's home hero: which slide is showing, how far
 * through it autoplay is, and the controls. Autoplay waits while the pointer
 * or focus is on the hero, while the tab is hidden and after the shopper
 * presses pause, and never starts for shoppers who prefer reduced motion.
 */
export class Autoplay {
	index = $state(0);
	/** 1 when the last change went forwards, -1 backwards. */
	dir = $state<1 | -1>(1);
	/** The slide shown before the current one, for transitions that need it. */
	previous = $state(-1);
	elapsed = $state(0);
	stopped = $state(false);
	#hovering = $state(false);
	#focused = $state(false);
	#hidden = $state(false);
	#startX: number | null = null;

	constructor(
		private readonly count: () => number,
		readonly interval = 6500
	) {}

	get many() {
		return this.count() > 1;
	}
	get paused() {
		return !this.many || this.#hovering || this.#focused || this.#hidden || this.stopped;
	}
	/** 0 to 1 through the current slide. */
	get progress() {
		return this.stopped ? 1 : Math.min(this.elapsed / this.interval, 1);
	}

	go = (i: number, dir?: 1 | -1) => {
		const n = this.count();
		if (!n) return;
		const next = ((i % n) + n) % n;
		if (next === this.index) return;
		this.dir = dir ?? (next > this.index ? 1 : -1);
		this.previous = this.index;
		this.index = next;
		this.elapsed = 0;
	};
	next = () => this.go(this.index + 1, 1);
	prev = () => this.go(this.index - 1, -1);
	toggle = () => (this.stopped = !this.stopped);

	/** Starts the clock. Call from onMount; returns the cleanup. */
	start() {
		if (matchMedia('(prefers-reduced-motion: reduce)').matches) this.stopped = true;
		const onVis = () => (this.#hidden = document.hidden);
		document.addEventListener('visibilitychange', onVis);
		let last = performance.now();
		const tick = (now: number) => {
			const dt = Math.min(now - last, 100);
			last = now;
			if (!this.paused) {
				this.elapsed += dt;
				if (this.elapsed >= this.interval) this.next();
			}
			raf = requestAnimationFrame(tick);
		};
		let raf = requestAnimationFrame(tick);
		return () => {
			cancelAnimationFrame(raf);
			document.removeEventListener('visibilitychange', onVis);
		};
	}

	/** Spread onto the hero's region: hover and focus pause, swipe and arrow keys move. */
	readonly region = {
		onpointerenter: (e: PointerEvent) => {
			if (e.pointerType === 'mouse') this.#hovering = true;
		},
		onpointerleave: () => (this.#hovering = false),
		onpointerdown: (e: PointerEvent) => {
			if (e.pointerType !== 'mouse') this.#startX = e.clientX;
		},
		onpointerup: (e: PointerEvent) => {
			if (this.#startX === null) return;
			const dx = e.clientX - this.#startX;
			this.#startX = null;
			if (Math.abs(dx) > 50) {
				if (dx < 0) this.next();
				else this.prev();
			}
		},
		onpointercancel: () => (this.#startX = null),
		onfocusin: () => (this.#focused = true),
		onfocusout: (e: FocusEvent) => {
			if (!(e.currentTarget as HTMLElement).contains(e.relatedTarget as Node))
				this.#focused = false;
		},
		onkeydown: (e: KeyboardEvent) => {
			if (e.key === 'ArrowRight') this.next();
			else if (e.key === 'ArrowLeft') this.prev();
		}
	};
}

export const pad2 = (n: number) => String(n).padStart(2, '0');
