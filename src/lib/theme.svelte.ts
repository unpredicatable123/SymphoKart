/**
 * Three theme states: light, dark, system (the default, no attribute).
 * Stored in localStorage and applied to <html data-theme> before first paint
 * by the inline script in app.html. Pages with data-theme-locked stay light.
 */
export type ThemeChoice = 'light' | 'system' | 'dark';

const KEY = 'symphokart-theme';

function read(): ThemeChoice {
	if (typeof localStorage === 'undefined') return 'system';
	const v = localStorage.getItem(KEY);
	return v === 'light' || v === 'dark' ? v : 'system';
}

class Theme {
	choice = $state<ThemeChoice>('system');

	init() {
		this.choice = read();
	}

	set(next: ThemeChoice) {
		this.choice = next;
		const root = document.documentElement;
		try {
			if (next === 'system') localStorage.removeItem(KEY);
			else localStorage.setItem(KEY, next);
		} catch {
			// storage blocked: the choice still applies to this page
		}
		if (root.hasAttribute('data-theme-locked')) return;
		if (next === 'system') root.removeAttribute('data-theme');
		else root.setAttribute('data-theme', next);
	}
}

export const theme = new Theme();
