/**
 * Formatting for an Indian audience. Dates are shown in IST whatever the
 * server's time zone, so server and browser render the same text.
 */
const TZ = 'Asia/Kolkata';

const dateFmt = new Intl.DateTimeFormat('en-IN', {
	day: 'numeric',
	month: 'short',
	year: 'numeric',
	timeZone: TZ
});
const dateTimeFmt = new Intl.DateTimeFormat('en-IN', {
	day: 'numeric',
	month: 'short',
	year: 'numeric',
	hour: 'numeric',
	minute: '2-digit',
	timeZone: TZ
});
const numberFmt = new Intl.NumberFormat('en-IN');
const inrFmt = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' });

export function formatDate(d: Date | string | null | undefined): string {
	return d ? dateFmt.format(new Date(d)) : '—';
}

export function formatDateTime(d: Date | string | null | undefined): string {
	return d ? dateTimeFmt.format(new Date(d)) : '—';
}

/** 123456 → "1,23,456" */
export function formatNumber(n: number): string {
	return numberFmt.format(n);
}

/** Amounts are stored in paise; 12345600 → "₹1,23,456.00" */
export function formatINR(paise: number): string {
	return inrFmt.format(paise / 100);
}

/** ₹100 for whole rupees, ₹99.50 otherwise: for headlines and offers, not bills. */
export function formatRupees(paise: number): string {
	const full = formatINR(paise);
	return paise % 100 === 0 ? full.replace(/\.00$/, '') : full;
}

/**
 * Short relative time: "now", "4m", "2h", "3d", then a date.
 * Pass `now` from the server load so server and browser agree.
 */
export function relativeTime(d: Date | string | null | undefined, now: number): string {
	if (!d) return '—';
	const diff = Math.max(0, now - new Date(d).getTime());
	const m = Math.floor(diff / 60_000);
	if (m < 1) return 'now';
	if (m < 60) return `${m}m`;
	const h = Math.floor(m / 60);
	if (h < 24) return `${h}h`;
	const days = Math.floor(h / 24);
	if (days < 30) return `${days}d`;
	return formatDate(d);
}

/** "Good morning" by the hour in IST. */
export function greeting(now: number): string {
	const hour = Number(
		new Intl.DateTimeFormat('en-IN', { hour: 'numeric', hourCycle: 'h23', timeZone: TZ }).format(
			now
		)
	);
	if (hour < 12) return 'Good morning';
	if (hour < 17) return 'Good afternoon';
	return 'Good evening';
}

export function firstName(name: string): string {
	return name.trim().split(/\s+/)[0] ?? name;
}
