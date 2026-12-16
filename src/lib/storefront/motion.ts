/**
 * Storefront motion: content below the fold fades and rises into place the
 * first time it scrolls into view. Content already on screen when the page
 * loads is left alone, so nothing flickers after hydration. The CSS lives in
 * StorefrontShell and is switched off for prefers-reduced-motion.
 */
export function reveal(node: HTMLElement, delay = 0) {
	if (typeof IntersectionObserver === 'undefined') return;
	if (node.getBoundingClientRect().top < window.innerHeight * 0.92) return;

	node.classList.add('sf-reveal');
	if (delay) node.style.setProperty('--sf-delay', `${Math.min(delay, 400)}ms`);
	const io = new IntersectionObserver(
		(entries) => {
			if (entries.some((e) => e.isIntersecting)) {
				node.classList.add('sf-in');
				io.disconnect();
			}
		},
		{ rootMargin: '0px 0px -6% 0px', threshold: 0.06 }
	);
	io.observe(node);
	return { destroy: () => io.disconnect() };
}

/** Initials for a store without a logo: "Summa & co" → "SC", "mouly" → "M". */
export function monogram(name: string) {
	const words = name
		.replace(/[^\p{L}\p{N}\s]/gu, ' ')
		.split(/\s+/)
		.filter(Boolean);
	if (!words.length) return '•';
	if (words.length === 1) return words[0]!.slice(0, 1).toUpperCase();
	return (words[0]!.slice(0, 1) + words[words.length - 1]!.slice(0, 1)).toUpperCase();
}

/**
 * Makes a home hero end exactly at the bottom of the window: --hero-top is
 * what sits above it (preview notice, offer bar, header), and the hero is
 * calc(100svh - var(--hero-top)) tall. Measured at the top of the page only,
 * because the header tightens on scroll. The CSS fallback covers first paint.
 */
export function fitWindow(node: HTMLElement) {
	const measure = () => {
		if (window.scrollY > 4) return;
		const top = Math.round(node.getBoundingClientRect().top + window.scrollY);
		node.style.setProperty('--hero-top', `${top}px`);
	};
	measure();
	// The header's height also changes when its fonts arrive or categories wrap.
	const header = document.querySelector('.vt-header');
	const ro = new ResizeObserver(measure);
	if (header) ro.observe(header);
	addEventListener('resize', measure);
	return {
		destroy() {
			ro.disconnect();
			removeEventListener('resize', measure);
		}
	};
}

/**
 * Reports a photo's own shape (width ÷ height) once it is known, so a frame
 * can take that shape instead of cropping or shrinking the photo.
 */
export function photoShape(node: HTMLImageElement, done: (ratio: number) => void) {
	const read = () => {
		if (node.naturalWidth && node.naturalHeight) {
			done(Math.min(2.4, Math.max(0.5, node.naturalWidth / node.naturalHeight)));
		}
	};
	if (node.complete) read();
	node.addEventListener('load', read);
	return { destroy: () => node.removeEventListener('load', read) };
}
