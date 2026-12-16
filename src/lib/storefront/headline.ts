/**
 * Sizing for the giant hero headlines. The width of a text is added up from
 * each typeface's own letter widths, so the server can already tell CSS how
 * large the type may be for any store name or slide title to fit its space.
 */

/** Letter widths in hundredths of an em, at each hero's weight and tracking. */
const FACES = {
	/** Archivo 760, 118% wide, capitals. */
	studio: {
		20: "'",
		25: ' ',
		30: 'I.,!',
		35: '-',
		65: 'JL17',
		70: 'F02345689₹',
		75: 'EPSTZ',
		80: 'BVY',
		85: 'ACDKRUX',
		90: 'GHNOQ&',
		105: 'M%',
		110: 'W'
	},
	/** Fraunces 330 at display size; its italic is never wider. */
	lotus: {
		15: "ij !.,'",
		20: 'fl-',
		25: 'tI',
		30: 'rsJ1',
		35: 'cez',
		40: 'agkvxy7',
		45: 'bdhnopquF2358',
		50: 'ELSZ469₹',
		55: 'ABPRTVXY0%',
		60: 'wCKU',
		65: 'DGHN&',
		70: 'mOQ',
		75: 'M',
		80: 'W'
	},
	/** Baloo 2 800, capitals. */
	bazaar: {
		15: ' ',
		20: ".,'",
		30: 'I-!',
		35: '1',
		40: 'J',
		50: 'EFLS2357₹',
		55: 'CPTYZ689',
		60: 'ABKRVX04',
		65: 'DGHNOU&',
		70: 'Q',
		75: 'M%',
		85: 'W'
	},
	/** Chakra Petch 700. */
	volt: {
		20: '.,',
		25: "ijlI '!",
		35: 'f1',
		40: 'rt-',
		45: 'z',
		50: 'svx7₹',
		55: 'abcdeghknopquyFJLTZ234',
		60: 'AEKPSVXY05689',
		65: 'BCDGHNOQRU&',
		70: 'w',
		75: 'M',
		85: 'mW%'
	},
	/** Marcellus, capitals. */
	mahal: {
		20: ".,'",
		25: 'J!',
		30: 'I1 ',
		40: '-',
		45: 'LS',
		50: 'EFP357',
		55: 'B2689₹',
		60: 'RT4',
		65: 'KVYZ',
		70: 'ACDUX',
		75: 'GHN',
		80: 'OQ0&',
		90: '%',
		100: 'W',
		105: 'M'
	}
} as const satisfies Record<string, Record<number, string>>;

export type Face = keyof typeof FACES;

/** Faces set as typed; the others are set in capitals. */
const MIXED_CASE: readonly Face[] = ['lotus', 'volt'];

const WIDTHS = Object.fromEntries(
	Object.entries(FACES).map(([face, groups]) => [
		face,
		new Map(
			Object.entries(groups).flatMap(([w, letters]) => [...letters].map((c) => [c, Number(w)]))
		)
	])
) as Record<Face, Map<string, number>>;

/** The width of a text on one line, in em, with a little room to spare. */
export function textWidth(text: string, face: Face): number {
	let sum = 0;
	// Letters the fonts do not have (Hindi, Tamil…) are counted generously.
	for (const c of MIXED_CASE.includes(face) ? text : text.toUpperCase())
		sum += WIDTHS[face].get(c) ?? (/\p{M}/u.test(c) ? 20 : 85);
	return (sum / 100) * 1.04;
}

/** The narrowest width, in em, that sets the text in at most this many lines. */
export function widthInLines(text: string, lines: number, face: Face): number {
	const words = text.trim().split(/\s+/);
	if (lines <= 1 || words.length === 1) return textWidth(words.join(' '), face);
	let best = Infinity;
	for (let i = 1; i < words.length; i++) {
		const first = textWidth(words.slice(0, i).join(' '), face);
		if (first >= best) break;
		best = Math.min(best, Math.max(first, widthInLines(words.slice(i).join(' '), lines - 1, face)));
	}
	return Math.min(best, textWidth(words.join(' '), face));
}

/**
 * How many lines to set a headline in, and how wide it is then. `shape` is
 * the width ÷ height of its space. It breaks onto another line only when the
 * type gets clearly bigger for it.
 */
export function fitLines(
	text: string,
	face: Face,
	shape: number,
	maxLines = 3
): { lines: number; em: number } {
	const words = text.trim().split(/\s+/).length;
	let best = { lines: 1, em: widthInLines(text, 1, face) };
	let size = Math.min(shape / best.em, 1);
	for (let lines = 2; lines <= Math.min(words, maxLines); lines++) {
		const em = widthInLines(text, lines, face);
		const next = Math.min(shape / em, 1 / lines);
		if (next > size * 1.3) {
			best = { lines, em };
			size = next;
		}
	}
	return best;
}

/**
 * A headline in two halves, split at the word boundary nearest the middle. A
 * single word is never cut: the slide's small label completes it ("HotWheels"
 * + "collection", "Welcome to" + "mouly"), or it stands alone.
 */
export function splitHeadline(title: string, label?: string | null): [string, string] {
	const t = title.trim();
	const words = t.split(/\s+/);
	if (words.length === 1) {
		const l = label?.trim() ?? '';
		if (l.endsWith(` ${t}`)) return [l.slice(0, -t.length).trim(), t];
		return [t, l.split(/\s+/).length === 1 ? l.toLowerCase() : ''];
	}
	let best = 1;
	let bestDiff = Infinity;
	for (let i = 1; i < words.length; i++) {
		const a = words.slice(0, i).join(' ').length;
		const diff = Math.abs(a - (t.length - a - 1));
		if (diff < bestDiff) [best, bestDiff] = [i, diff];
	}
	return [words.slice(0, best).join(' '), words.slice(best).join(' ')];
}
