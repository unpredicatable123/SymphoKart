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
