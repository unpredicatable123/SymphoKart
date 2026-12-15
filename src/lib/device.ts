/** "Mozilla/5.0 (Windows NT 10.0; …) Chrome/131…" → "Chrome on Windows" */
export function deviceLabel(userAgent: string | null | undefined): string {
	if (!userAgent) return 'Unknown device';
	const ua = userAgent;
	const browser = /Edg\//.test(ua)
		? 'Edge'
		: /OPR\/|Opera/.test(ua)
			? 'Opera'
			: /Firefox\//.test(ua)
				? 'Firefox'
				: /Chrome\/|CriOS\//.test(ua)
					? 'Chrome'
					: /Safari\//.test(ua)
						? 'Safari'
						: null;
	const os = /iPhone/.test(ua)
		? 'iPhone'
		: /iPad/.test(ua)
			? 'iPad'
			: /Android/.test(ua)
				? 'Android'
				: /Windows/.test(ua)
					? 'Windows'
					: /Mac OS X|Macintosh/.test(ua)
						? 'Mac'
						: /Linux/.test(ua)
							? 'Linux'
							: null;
	if (browser && os) return `${browser} on ${os}`;
	return browser ?? os ?? 'Unknown device';
}

/** Material icon for the device type. */
export function deviceIcon(userAgent: string | null | undefined): string {
	if (!userAgent) return 'devices';
	if (/iPhone|Android.*Mobile/.test(userAgent)) return 'smartphone';
	if (/iPad|Android/.test(userAgent)) return 'tablet';
	return 'computer';
}
