import type { MetrixPagination } from "./types";

export type HtmlParser = (html: string) => Document;

export const defaultHtmlParser: HtmlParser = (html) =>
	new DOMParser().parseFromString(html, "text/html");

export function parseFragment(parseHtml: HtmlParser, html: string): Document {
	return parseHtml(`<!doctype html><html><body>${html}</body></html>`);
}

export function text(node: Element | null | undefined): string {
	return (node?.textContent ?? "")
		.replace(/[\u200b-\u200d\ufeff]/gi, "")
		.replace(/\s+/g, " ")
		.trim();
}

const NAMED_HTML_ENTITIES: Record<string, string> = {
	amp: "&",
	lt: "<",
	gt: ">",
	quot: '"',
	apos: "'",
	nbsp: " ",
	rarr: "→",
	larr: "←",
	uarr: "↑",
	darr: "↓",
	harr: "↔",
	ndash: "–",
	mdash: "—",
	hellip: "…",
	middot: "·",
	bull: "•",
	copy: "©",
	reg: "®",
	trade: "™",
	deg: "°",
	plusmn: "±",
	times: "×",
	divide: "÷",
	euro: "€",
	pound: "£",
	yen: "¥",
	cent: "¢",
	sect: "§",
	para: "¶",
	laquo: "«",
	raquo: "»",
	lsquo: "‘",
	rsquo: "’",
	ldquo: "“",
	rdquo: "”",
	bdquo: "„",
	sup2: "²",
	sup3: "³",
	frac12: "½",
	frac14: "¼",
	frac34: "¾",
};

export function decodeHtmlEntities(value: string): string {
	return value.replace(
		/&(#x?[0-9a-f]+|[a-z][a-z0-9]+);/gi,
		(match, entity: string) => {
			if (entity.startsWith("#")) {
				const isHex = entity[1]?.toLowerCase() === "x";
				const code = Number.parseInt(
					isHex ? entity.slice(2) : entity.slice(1),
					isHex ? 16 : 10,
				);
				return code >= 0 && code <= 0x10ffff
					? String.fromCodePoint(code)
					: match;
			}
			return NAMED_HTML_ENTITIES[entity.toLowerCase()] ?? match;
		},
	);
}

export function textExcluding(
	node: Element | null | undefined,
	selector: string,
): string {
	if (!node) return "";
	const clone = node.cloneNode(true) as Element;
	for (const child of Array.from(clone.querySelectorAll(selector))) {
		child.remove();
	}
	return text(clone);
}

export function attr(
	node: Element | null | undefined,
	name: string,
): string | undefined {
	const value = node?.getAttribute(name)?.trim();
	return value ? value : undefined;
}

export function numberFrom(
	input: string | number | null | undefined,
): number | undefined {
	if (typeof input === "number") {
		return Number.isFinite(input) ? input : undefined;
	}
	if (!input) return undefined;
	const match = input.replace(/,/g, "").match(/-?\d+(?:\.\d+)?/);
	if (!match) return undefined;
	const value = Number(match[0]);
	return Number.isFinite(value) ? value : undefined;
}

export function escapeRegExp(value: string): string {
	return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function expandYear(value: string): string {
	if (value.length !== 2) return value;
	return Number(value) >= 70 ? `19${value}` : `20${value}`;
}

function parseOffsetMinutes(value?: string): number | undefined {
	if (!value) return undefined;
	const match = value.match(/^([+-])(\d{2}):?(\d{2})$/);
	if (!match) return undefined;
	const minutes = Number(match[2]) * 60 + Number(match[3]);
	if (!Number.isFinite(minutes)) return undefined;
	return match[1] === "-" ? -minutes : minutes;
}

function buildIsoDate(
	year: string,
	month: string,
	day: string,
	hours = "0",
	minutes = "0",
	seconds = "0",
	offset?: string,
): string | undefined {
	const monthNumber = Number(month);
	const dayNumber = Number(day);
	if (
		!Number.isInteger(monthNumber) ||
		monthNumber < 1 ||
		monthNumber > 12 ||
		!Number.isInteger(dayNumber) ||
		dayNumber < 1 ||
		dayNumber > 31
	) {
		return undefined;
	}

	const timestamp = Date.UTC(
		Number(year),
		monthNumber - 1,
		dayNumber,
		Number(hours),
		Number(minutes),
		Number(seconds),
	);
	if (!Number.isFinite(timestamp)) return undefined;

	const offsetMinutes = parseOffsetMinutes(offset);
	return new Date(
		offsetMinutes === undefined
			? timestamp
			: timestamp - offsetMinutes * 60_000,
	).toISOString();
}

export type MetrixDateFormat =
	| "auto"
	| "d/m/Y"
	| "m/d/Y"
	| "d.m.Y"
	| "Y-m-d"
	| "Y/m/d";

const ISO_DATE =
	/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?\s*([+-]\d{2}:?\d{2})?/;
const YEAR_SLASH_DATE =
	/^(\d{4})\/(\d{1,2})\/(\d{1,2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?\s*([+-]\d{2}:?\d{2})?/;
const SLASH_DATE =
	/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?\s*([+-]\d{2}:?\d{2})?/;
const DOT_DATE =
	/^(\d{1,2})\.(\d{1,2})\.(\d{2,4})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?\s*([+-]\d{2}:?\d{2})?/;
const DATE_CANDIDATE =
	/(?:\d{4}[-/]\d{1,2}[-/]\d{1,2}|\d{1,2}[./]\d{1,2}[./]\d{2,4})(?:\s+\d{1,2}:\d{2}(?::\d{2})?)?(?:\s*[+-]\d{2}:?\d{2})?/;

export function parseDateTime(
	input: string | null | undefined,
	format: MetrixDateFormat = "auto",
): string | undefined {
	const value = input?.replace(/\u00a0/g, " ").trim();
	if (!value) return undefined;

	let match = value.match(ISO_DATE);
	if (match) {
		return buildIsoDate(
			match[1],
			match[2],
			match[3],
			match[4],
			match[5],
			match[6],
			match[7],
		);
	}

	match = value.match(YEAR_SLASH_DATE);
	if (match) {
		return buildIsoDate(
			match[1],
			match[2],
			match[3],
			match[4],
			match[5],
			match[6],
			match[7],
		);
	}

	match = value.match(SLASH_DATE);
	if (match) {
		const first = Number(match[1]);
		const second = Number(match[2]);
		const dayFirst =
			format === "d/m/Y" || (format === "auto" && first > 12);
		const month = dayFirst ? second : first;
		const day = dayFirst ? first : second;
		return buildIsoDate(
			expandYear(match[3]),
			String(month),
			String(day),
			match[4],
			match[5],
			match[6],
			match[7],
		);
	}

	match = value.match(DOT_DATE);
	if (match) {
		return buildIsoDate(
			expandYear(match[3]),
			match[2],
			match[1],
			match[4],
			match[5],
			match[6],
			match[7],
		);
	}

	const timestamp = Date.parse(value);
	if (Number.isNaN(timestamp)) return undefined;
	return new Date(timestamp).toISOString();
}

export function parseDateTimeFromText(
	input: string | null | undefined,
	format: MetrixDateFormat = "auto",
): string | undefined {
	const value = input?.replace(/\u00a0/g, " ").trim();
	if (!value) return undefined;
	const match = value.match(DATE_CANDIDATE);
	return match ? parseDateTime(match[0], format) : undefined;
}

export function parseDateRange(
	input: string | null | undefined,
	format: MetrixDateFormat = "auto",
): { start?: string; end?: string } {
	const value = input?.replace(/[\u2013\u2014]/g, "-").trim();
	if (!value) return {};
	const parts = value.split(/\s+-\s+/);
	if (parts.length !== 2) {
		return { start: parseDateTime(value, format) };
	}
	return {
		start: parseDateTime(parts[0], format),
		end: parseDateTime(parts[1], format),
	};
}

export function idFromHref(
	href: string | null | undefined,
	kind: "competition" | "player" | "course" | "club",
): string | undefined {
	if (!href) return undefined;
	const patterns: Record<typeof kind, RegExp> = {
		competition: /\/(\d+)(?:$|[/?&#])/,
		player: /\/player\/(\d+)/i,
		course: /\/course\/(\d+)/i,
		club: /\/club\/(\d+)/i,
	};
	return href.match(patterns[kind])?.[1];
}

export function absoluteUrl(
	href: string | null | undefined,
	baseUrl: string,
): string | undefined {
	if (!href) return undefined;
	try {
		return new URL(href, baseUrl).toString();
	} catch {
		return undefined;
	}
}

export function parsePagination(doc: Document): MetrixPagination {
	const pagination = doc.querySelector(".pagination");
	if (!pagination) {
		return { currentPage: 1, hasPrevious: false, hasNext: false };
	}

	const currentPageElement = pagination.querySelector(".current");
	const currentPage = numberFrom(currentPageElement?.textContent) ?? 1;

	const previousButton = pagination.querySelector(".pagination-previous");
	const nextButton = pagination.querySelector(".pagination-next");

	return {
		currentPage,
		hasPrevious: Boolean(
			previousButton && !previousButton.classList.contains("disabled"),
		),
		hasNext: Boolean(nextButton && !nextButton.classList.contains("disabled")),
	};
}

export interface HtmlOption {
	value: string;
	label: string;
}

export function readFormValues(form: Element): URLSearchParams {
	const body = new URLSearchParams();

	for (const input of Array.from(form.querySelectorAll("input[name]"))) {
		const type = (input.getAttribute("type") ?? "text").toLowerCase();
		if (type === "file" || type === "submit" || type === "button") continue;
		if (
			(type === "radio" || type === "checkbox") &&
			!input.hasAttribute("checked")
		) {
			continue;
		}
		body.set(
			input.getAttribute("name") ?? "",
			input.getAttribute("value") ?? "",
		);
	}

	for (const select of Array.from(form.querySelectorAll("select[name]"))) {
		const options = Array.from(select.querySelectorAll("option"));
		const selected =
			options.find((option) => option.hasAttribute("selected")) ?? options[0];
		body.set(
			select.getAttribute("name") ?? "",
			selected?.getAttribute("value") ?? select.getAttribute("value") ?? "",
		);
	}

	for (const textarea of Array.from(form.querySelectorAll("textarea[name]"))) {
		body.set(textarea.getAttribute("name") ?? "", textarea.textContent ?? "");
	}

	return body;
}

export function parseOptionList(doc: Document): HtmlOption[] {
	return Array.from(doc.querySelectorAll("option")).map((option) => {
		const rawValue = option.getAttribute("value") ?? "";
		let value = rawValue.replace(/\+/g, " ");
		try {
			value = decodeURIComponent(rawValue.replace(/\+/g, " "));
		} catch {
			// Keep the space-normalized raw value when it is not valid encoding.
		}
		return { value, label: text(option) };
	});
}

export function tableCells(row: Element): Element[] {
	return Array.from(row.children).filter(
		(child) => child.tagName === "TD" || child.tagName === "TH",
	);
}

export function tableBodyRows(table: Element): Element[] {
	const rows = Array.from(table.querySelectorAll("tbody tr"));
	if (rows.length > 0) return rows;
	return Array.from(table.children).filter((child) => child.tagName === "TR");
}

export function tableColumns(table: Element): string[] {
	const head = table.querySelector("thead");
	if (!head) return [];
	return Array.from(head.querySelectorAll("th")).map((cell) => text(cell));
}

export interface HeaderGroup {
	label: string;
	playerCount?: number;
	rows: Element[];
}

export function readHeaderGroups(
	table: Element,
	firstHeadIsColumns = true,
): { columns: string[]; groups: HeaderGroup[] } {
	const heads = Array.from(table.querySelectorAll("thead"));
	const columns = firstHeadIsColumns
		? (heads[0] ? Array.from(heads[0].querySelectorAll("th")).map(text) : [])
		: [];
	const groups: HeaderGroup[] = [];
	const startIndex = firstHeadIsColumns ? 1 : 0;

	for (let index = startIndex; index < heads.length; index += 1) {
		const head = heads[index];
		const headerCells = head.querySelectorAll("th");
		const rawLabel = text(headerCells[1]) || text(headerCells[0]);
		if (!rawLabel) continue;

		const playerCount = numberFrom(rawLabel.match(/\((\d+)\)/)?.[1]);
		const label = rawLabel.replace(/\(\d+\)/, "").trim();
		const rows: Element[] = [];

		let next: Element | null = head.nextElementSibling;
		while (next && next.tagName !== "THEAD") {
			if (next.tagName === "TR") {
				rows.push(next);
			} else if (next.tagName === "TBODY") {
				rows.push(...Array.from(next.querySelectorAll("tr")));
			}
			next = next.nextElementSibling;
		}

		groups.push({ label, playerCount, rows });
	}

	return { columns, groups };
}

export function findScript(
	doc: Document,
	needle: string,
): HTMLScriptElement | undefined {
	return Array.from(doc.querySelectorAll("script:not([src])")).find((script) =>
		(script.textContent ?? "").includes(needle),
	) as HTMLScriptElement | undefined;
}

export function extractJsonVariable(
	script: string,
	name: string,
): unknown {
	const escapedName = escapeRegExp(name);
	const singleQuoted = new RegExp(
		`(?:var|let|const)?\\s*${escapedName}\\s*=\\s*JSON\\.parse\\(\\s*'((?:\\\\.|[^'])*)'\\s*\\)`,
		"i",
	);
	const doubleQuoted = new RegExp(
		`(?:var|let|const)?\\s*${escapedName}\\s*=\\s*JSON\\.parse\\(\\s*"((?:\\\\.|[^"])*)"\\s*\\)`,
		"i",
	);

	const match = script.match(singleQuoted) ?? script.match(doubleQuoted);
	if (!match) return undefined;

	try {
		return JSON.parse(match[1].replace(/\\'/g, "'"));
	} catch {
		return undefined;
	}
}

export function backgroundImageUrl(
	node: Element | null | undefined,
): string | undefined {
	const style = node?.getAttribute("style") ?? "";
	const match = style.match(/background-image:\s*url\(['"]?(.*?)['"]?\)/i);
	return match?.[1]?.trim() || undefined;
}
