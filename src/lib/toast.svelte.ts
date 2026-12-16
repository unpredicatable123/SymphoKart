/**
 * Short messages that pop up in the corner and leave by themselves
 * (design.md, Toasts): "Changes saved", "Marked as delivered". Shown by
 * <Toaster> in the merchant admin and the storefront. Pages usually use
 * <Notify>, which turns a form result into a toast.
 *
 * Errors do not belong here: they stay on the page, next to what to fix.
 */
export type ToastTone = 'success' | 'info' | 'warning';
export type Toast = { id: number; message: string; tone: ToastTone };

const MAX = 3;
let nextId = 0;

export const toasts = $state<{ list: Toast[] }>({ list: [] });

export function showToast(message: string, tone: ToastTone = 'success') {
	// Saving again replaces the same message instead of stacking copies.
	const rest = toasts.list.filter((t) => t.message !== message);
	toasts.list = [...rest, { id: ++nextId, message, tone }].slice(-MAX);
}

export function dismissToast(id: number) {
	toasts.list = toasts.list.filter((t) => t.id !== id);
}
