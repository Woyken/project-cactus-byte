import {
	defaultHtmlParser,
	parseFragment,
	type HtmlParser,
	type MetrixDateFormat,
} from "./dom";
import { ApiResource } from "./resources/api";
import { AssociationsResource } from "./resources/associations";
import { BagtagsResource } from "./resources/bagtags";
import { ClubResource } from "./resources/club";
import { ClubsResource } from "./resources/clubs";
import { CompetitionResource } from "./resources/competition";
import { CompetitionsResource } from "./resources/competitions";
import { CourseResource } from "./resources/course";
import { CoursesResource } from "./resources/courses";
import { DashboardResource } from "./resources/dashboard";
import { PlayerResource } from "./resources/player";
import { ProfileResource } from "./resources/profile";
import { SearchResource } from "./resources/search";

export type QueryValue = string | number | boolean | null | undefined;
export type QueryParams = Record<string, QueryValue>;

export class MetrixError extends Error {
	readonly url?: string;

	constructor(message: string, url?: string) {
		super(message);
		this.name = "MetrixError";
		this.url = url;
	}
}

export class MetrixHttpError extends MetrixError {
	readonly status: number;
	readonly body?: string;

	constructor(status: number, url: string, body?: string) {
		super(`Metrix request failed with HTTP ${status}`, url);
		this.name = "MetrixHttpError";
		this.status = status;
		this.body = body;
	}
}

export class MetrixParseError extends MetrixError {
	readonly resource: string;

	constructor(resource: string, message: string, url?: string) {
		super(`${resource}: ${message}`, url);
		this.name = "MetrixParseError";
		this.resource = resource;
	}
}

export class MetrixAuthError extends MetrixError {
	constructor(url?: string) {
		super("Metrix session is not authenticated", url);
		this.name = "MetrixAuthError";
	}
}

export interface MetrixClientOptions {
	baseUrl?: string;
	fetch?: typeof fetch;
	parseHtml?: HtmlParser;
	credentials?: RequestCredentials;
	integrationCode?: string;
	dateFormat?: MetrixDateFormat;
}

export class MetrixClient {
	readonly baseUrl: string;
	readonly parseHtml: HtmlParser;
	readonly fetchImpl: typeof fetch;
	readonly credentials: RequestCredentials;
	readonly integrationCode?: string;
	dateFormat: MetrixDateFormat;
	private dateFormatPromise?: Promise<MetrixDateFormat>;

	readonly api: ApiResource;
	readonly competitions: CompetitionsResource;
	readonly competition: CompetitionResource;
	readonly courses: CoursesResource;
	readonly course: CourseResource;
	readonly clubs: ClubsResource;
	readonly club: ClubResource;
	readonly player: PlayerResource;
	readonly bagtags: BagtagsResource;
	readonly search: SearchResource;
	readonly associations: AssociationsResource;
	readonly dashboard: DashboardResource;
	readonly profile: ProfileResource;

	constructor(options: MetrixClientOptions = {}) {
		this.baseUrl =
			options.baseUrl ??
			(typeof location !== "undefined"
				? location.origin
				: "https://discgolfmetrix.com");
		this.parseHtml = options.parseHtml ?? defaultHtmlParser;
		this.fetchImpl = options.fetch ?? globalThis.fetch.bind(globalThis);
		this.credentials = options.credentials ?? "same-origin";
		this.integrationCode = options.integrationCode;
		this.dateFormat = options.dateFormat ?? "auto";

		this.api = new ApiResource(this);
		this.competitions = new CompetitionsResource(this);
		this.competition = new CompetitionResource(this);
		this.courses = new CoursesResource(this);
		this.course = new CourseResource(this);
		this.clubs = new ClubsResource(this);
		this.club = new ClubResource(this);
		this.player = new PlayerResource(this);
		this.bagtags = new BagtagsResource(this);
		this.search = new SearchResource(this);
		this.associations = new AssociationsResource(this);
		this.dashboard = new DashboardResource(this);
		this.profile = new ProfileResource(this);
	}

	url(path: string, params: QueryParams = {}): string {
		const base = this.baseUrl || "https://discgolfmetrix.com";
		const url = new URL(path, base);
		for (const [key, value] of Object.entries(params)) {
			if (value === undefined || value === null || value === "") continue;
			url.searchParams.set(key, String(value));
		}
		return url.toString();
	}

	async get(
		path: string,
		params: QueryParams = {},
	): Promise<Response> {
		const url = this.url(path, params);
		const response = await this.fetchImpl(url, {
			credentials: this.credentials,
			headers: {
				Accept: "text/html,application/json;q=0.9,*/*;q=0.8",
			},
		});

		if (!response.ok) {
			throw await this.httpError(response, url);
		}
		if (isLoginUrl(response.url)) {
			throw new MetrixAuthError(response.url);
		}

		return response;
	}

	async getText(path: string, params: QueryParams = {}): Promise<string> {
		const response = await this.get(path, params);
		return response.text();
	}

	async getBlob(path: string, params: QueryParams = {}): Promise<Blob> {
		const response = await this.get(path, params);
		return response.blob();
	}

	async isAuthenticated(): Promise<boolean> {
		try {
			const doc = await this.getDocument("?u=account_edit");
			return this.isSignedIn(doc);
		} catch (error) {
			if (error instanceof MetrixAuthError) return false;
			throw error;
		}
	}

	async ensureDateFormat(): Promise<MetrixDateFormat> {
		if (this.dateFormat !== "auto") return this.dateFormat;
		if (this.dateFormatPromise) return this.dateFormatPromise;

		this.dateFormatPromise = (async () => {
			try {
				const doc = await this.getDocument("?u=account_edit");
				if (!this.isSignedIn(doc)) return this.dateFormat;
				const dateSelect = doc.querySelector(
					'select[name="date_format"]',
				);
				const dateValue = selectedValue(dateSelect);
				if (
					dateValue === "d/m/Y" ||
					dateValue === "m/d/Y" ||
					dateValue === "d.m.Y" ||
					dateValue === "Y-m-d"
				) {
					this.dateFormat = dateValue;
					return this.dateFormat;
				}

				const language = selectedValue(
					doc.querySelector('select[name="language_code"]'),
				);
				if (language) {
					this.dateFormat = defaultDateFormatForLanguage(language);
				}
			} catch {
				// Public sessions have no account page; use the auto heuristic.
			}
			return this.dateFormat;
		})();

		return this.dateFormatPromise;
	}

	assertNotLoginPage(text: string, url?: string): void {
		if (
			text.includes('name="Login"') ||
			text.includes("Metrix User Profile")
		) {
			throw new MetrixAuthError(url);
		}
	}

	async post(
		path: string,
		body: BodyInit,
		params: QueryParams = {},
	): Promise<Response> {
		const url = this.url(path, params);
		const response = await this.fetchImpl(url, {
			method: "POST",
			credentials: this.credentials,
			body,
			headers: {
				Accept: "text/html,application/json;q=0.9,*/*;q=0.8",
			},
		});

		if (!response.ok) {
			throw await this.httpError(response, url);
		}
		if (isLoginUrl(response.url)) {
			throw new MetrixAuthError(response.url);
		}

		return response;
	}

	private async httpError(
		response: Response,
		url: string,
	): Promise<MetrixHttpError> {
		let body = "";
		try {
			body = (await response.clone().text()).slice(0, 300);
		} catch {
			// Ignore unreadable bodies.
		}
		return new MetrixHttpError(response.status, url, body || undefined);
	}

	async postForm(
		path: string,
		fields: Record<string, string> | URLSearchParams,
		params: QueryParams = {},
	): Promise<Response> {
		const body =
			fields instanceof URLSearchParams
				? fields
				: new URLSearchParams(fields);
		return this.post(path, body, params);
	}

	async postMultipart(
		path: string,
		form: FormData,
		params: QueryParams = {},
	): Promise<Response> {
		return this.post(path, form, params);
	}

	async getJson<T>(path: string, params: QueryParams = {}): Promise<T> {
		const body = await this.getText(path, params);
		try {
			return JSON.parse(body) as T;
		} catch {
			throw new MetrixParseError(
				"json",
				"Response was not valid JSON",
				this.url(path, params),
			);
		}
	}

	async getDocument(
		path: string,
		params: QueryParams = {},
	): Promise<Document> {
		const html = await this.getText(path, params);
		return this.parseHtml(html);
	}

	parseFragment(html: string): Document {
		return parseFragment(this.parseHtml, html);
	}

	isSignedIn(doc: Document): boolean {
		return (
			doc
				.querySelector('meta[name="user-logged-in"]')
				?.getAttribute("content") === "true"
		);
	}

	assertSignedIn(doc: Document, url?: string): void {
		if (!this.isSignedIn(doc)) {
			throw new MetrixAuthError(url);
		}
	}
}

export function createMetrixClient(
	options: MetrixClientOptions = {},
): MetrixClient {
	return new MetrixClient(options);
}

function selectedValue(select: Element | null): string {
	if (!select) return "";
	const options = Array.from(select.querySelectorAll("option"));
	const selected =
		options.find((option) => option.hasAttribute("selected")) ?? options[0];
	return selected?.getAttribute("value") ?? "";
}

function defaultDateFormatForLanguage(language: string): MetrixDateFormat {
	switch (language) {
		case "lt":
			return "Y-m-d";
		case "de":
		case "et":
		case "lv":
		case "pl":
		case "fi":
			return "d.m.Y";
		case "ja":
			return "Y/m/d";
		default:
			return "m/d/Y";
	}
}

function isLoginUrl(value: string): boolean {
	if (!value) return false;
	try {
		return new URL(value).searchParams.get("u") === "login";
	} catch {
		return value.includes("u=login");
	}
}
