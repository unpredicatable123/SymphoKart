/**
 * Links and actions the server sends with a record (HATEOAS: the response
 * itself says what can be done next).
 *
 * The rules that build them live in src/lib/server/flow: they look at the
 * record's state and the person's role, and leave out whatever is not allowed
 * now. Pages never work that out for themselves; <ActionLink> draws whatever
 * arrives, so a new step or rule changes one server file and every page
 * follows. The server still checks every request: a missing link is a
 * courtesy, not the lock.
 *
 * Types and small pure helpers only, safe for the browser.
 */
export type LinkField = {
	name: string;
	label: string;
	type: 'text' | 'textarea' | 'url' | 'money' | 'number' | 'date' | 'select' | 'checkbox';
	value?: string;
	checked?: boolean;
	required?: boolean;
	maxlength?: number;
	placeholder?: string;
	hint?: string;
	/** Suggestions for a text field; anything else can still be typed. */
	options?: readonly string[];
	/** What a select offers. */
	choices?: { value: string; label: string }[];
	/** The last day a date field accepts. */
	max?: string;
	mono?: boolean;
};

export type Link = {
	/** What the link means for this record: 'pack', 'ship', 'refund', 'customer'… */
	rel: string;
	label: string;
	href: string;
	/** GET opens a page; POST changes something. */
	method: 'GET' | 'POST';
	icon?: string;
	/** primary: the natural next step. destructive: cancels, declines or deletes. */
	tone: 'primary' | 'secondary' | 'destructive';
	/** Values sent along without asking. */
	data?: Record<string, string>;
	/** What the person fills in first. */
	fields?: LinkField[];
	/** What the button under the fields says, when it is not the label: "Edit" opens, "Save" sends. */
	submit?: string;
	/** A question to answer before it runs. */
	confirm?: string;
	/** One line of help, shown with the fields or the question. */
	hint?: string;
	/** Cannot be done now or by this person, and why. Shown as text, never as a button. */
	blocked?: string;
	/** Opens outside the admin (storefront, courier). */
	external?: boolean;
	/** Needs a full page load (printable pages, the storefront). */
	reload?: boolean;
};

/** What every action answers with: what happened, and what can follow. */
export type ActionDone = { done: string; next?: Link[] };
/** …or what to correct, by field name. */
export type ActionFailed = { message?: string; errors?: Record<string, string> };

export const findLink = (links: Link[], rel: string): Link | undefined =>
	links.find((l) => l.rel === rel && !l.blocked);

export const blockedReason = (links: Link[], rel: string): string | undefined =>
	links.find((l) => l.rel === rel)?.blocked;

/** The natural next step, if there is one. */
export const nextStep = (links: Link[]): Link | undefined =>
	links.find((l) => l.tone === 'primary' && !l.blocked);
