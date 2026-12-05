import type { MetrixClient, QueryParams } from "../client";
import {
	absoluteUrl,
	decodeHtmlEntities,
	idFromHref,
	numberFrom,
	parseDateRange,
	parseDateTime,
	parsePagination,
	tableCells,
	text,
	textExcluding,
} from "../dom";
import type {
	CompetitionListItem,
	CompetitionListPage,
	CompetitionMapItem,
	CompetitionSearchFilters,
	MetrixFilterOption,
} from "../types";

type FilterContent =
	| "country_search"
	| "club_search"
	| "course_search"
	| "division_search"
	| "type_search"
	| "my_search";

export class CompetitionsResource {
	constructor(private readonly client: MetrixClient) {}

	async search(
		filters: CompetitionSearchFilters = {},
	): Promise<CompetitionListPage> {
		const isList = filters.view === "list";
		const html = await this.client.getText(
			isList
				? "competitions_list_server.php"
				: "competitions_server.php",
			toSearchParams(filters),
		);
		const doc = this.client.parseFragment(html);
		const dateFormat = await this.client.ensureDateFormat();

		return {
			competitions: isList
				? parseCompetitionRows(doc, this.client.baseUrl, dateFormat)
				: parseCompetitionCards(doc, this.client.baseUrl, dateFormat),
			pagination: parsePagination(doc),
		};
	}

	async map(
		filters: CompetitionSearchFilters = {},
	): Promise<CompetitionMapItem[]> {
		const raw = await this.client.getJson<
			Array<
				[
					string,
					string,
					number,
					number,
					string,
					string,
					string,
					string,
					string?,
				]
			>
		>("competitions_map_server.php", toSearchParams(filters));

		return raw.map((item) => ({
			id: String(item[0]),
			name: decodeHtmlEntities(String(item[1])),
			latitude: Number(item[2]),
			longitude: Number(item[3]),
			date: String(item[4]),
			time: String(item[5]),
			type: String(item[6]),
			course: decodeHtmlEntities(String(item[7])),
			comment: item[8]
				? decodeHtmlEntities(String(item[8]))
				: undefined,
			url: absoluteUrl(`/${item[0]}`, this.client.baseUrl) ?? `/${item[0]}`,
		}));
	}

	async countries(
		filters: CompetitionSearchFilters = {},
	): Promise<MetrixFilterOption[]> {
		return this.listFilters("country_search", filters);
	}

	async clubs(
		filters: CompetitionSearchFilters = {},
	): Promise<MetrixFilterOption[]> {
		return this.listFilters("club_search", filters);
	}

	async courses(
		filters: CompetitionSearchFilters = {},
	): Promise<MetrixFilterOption[]> {
		return this.listFilters("course_search", filters);
	}

	async divisions(
		filters: CompetitionSearchFilters = {},
	): Promise<MetrixFilterOption[]> {
		return this.listFilters("division_search", filters);
	}

	async types(
		filters: CompetitionSearchFilters = {},
	): Promise<MetrixFilterOption[]> {
		return this.listFilters("type_search", filters);
	}

	async my(
		filters: CompetitionSearchFilters = {},
	): Promise<MetrixFilterOption[]> {
		return this.listFilters("my_search", filters);
	}

	private async listFilters(
		content: FilterContent,
		filters: CompetitionSearchFilters,
	): Promise<MetrixFilterOption[]> {
		const raw = await this.client.getJson<
			Array<Record<string, string | number>>
		>("api_internal.php", {
			content,
			...toFilterParams(filters),
		});

		return raw.map((item) => ({
			code: String(item.Code ?? ""),
			id: item.ID === undefined ? undefined : String(item.ID),
			name: decodeHtmlEntities(String(item.Name ?? "")),
			fullName:
				item.Fullname === undefined
					? undefined
					: decodeHtmlEntities(String(item.Fullname)),
			count: numberFrom(item.Count),
			type: item.Type === undefined ? undefined : String(item.Type),
		}));
	}
}

function toSearchParams(filters: CompetitionSearchFilters): QueryParams {
	const params: QueryParams = {
		name: filters.name,
		date1: filters.date1,
		date2: filters.date2,
		registration_date1: filters.registrationDate1,
		registration_date2: filters.registrationDate2,
		registration_open: filters.registrationOpen,
		registration_will_open: filters.registrationWillOpen,
		country_code: filters.countryCode,
		association_id: filters.associationId,
		course_id: filters.courseId,
		area: filters.area,
		city: filters.city,
		division: filters.division,
		my: filters.my,
		my_all: filters.myAll,
		type: filters.type,
		view: filters.view === "list" ? 2 : filters.view === "grid" ? 1 : undefined,
		sort_name: filters.sortName,
		sort_order: filters.sortOrder,
		from: filters.from ?? 1,
		to: filters.to ?? 30,
		page: filters.page ?? "all",
	};

	if (filters.clubId) {
		params.clubid = filters.clubId;
		params.clubtype = filters.clubType;
	}
	if (filters.closeToMe) {
		params.close_to_me = filters.closeToMe;
		params.lat = filters.lat;
		params.lng = filters.lng;
	}

	return params;
}

function toFilterParams(filters: CompetitionSearchFilters): QueryParams {
	return {
		competition_name: filters.name,
		date1: filters.date1,
		date2: filters.date2,
		registration_date1: filters.registrationDate1,
		registration_date2: filters.registrationDate2,
		registration_open: filters.registrationOpen,
		country_code: filters.countryCode,
		association_id: filters.associationId,
		club_type: filters.clubType,
		club_id: filters.clubId,
		course_id: filters.courseId,
		close_to_me: filters.closeToMe,
		area: filters.area,
		city: filters.city,
		division: filters.division,
		my: filters.my,
		type: filters.type,
		my_all: filters.myAll,
		lat: filters.lat,
		lng: filters.lng,
	};
}

function parseCompetitionCards(
	doc: Document,
	baseUrl: string,
	dateFormat: Parameters<typeof parseDateTime>[1],
): CompetitionListItem[] {
	const competitions: CompetitionListItem[] = [];

	for (const card of Array.from(doc.querySelectorAll(".column a.gridlist"))) {
		const section = card.querySelector("section");
		if (!section) continue;

		const href = card.getAttribute("href");
		const id = idFromHref(href, "competition");
		if (!id) continue;

		const name = text(section.querySelector("h2"));
		if (!name) continue;

		const type = text(
			section.querySelector(".wrapper-competition-type .competition-type"),
		);
		const base = {
			id,
			name,
			type: type || undefined,
			url: absoluteUrl(href, baseUrl) ?? href ?? `/${id}`,
		};

		let startLabel: string | undefined;
		let course: string | undefined;
		let location: string | undefined;
		let playerCount: number | undefined;
		let registrationStatus: string | undefined;
		let comments: string | undefined;

		for (const item of Array.from(
			section.querySelectorAll(".metadata-list li"),
		)) {
			const itemText = text(item);
			const icon =
				item.querySelector("use")?.getAttribute("xlink:href") ??
				item.querySelector("use")?.getAttribute("href") ??
				"";

			if (item.querySelector(".fi-clock")) {
				startLabel = itemText;
			} else if (icon.includes("icon_flag_triangle")) {
				course = itemText;
			} else if (icon.includes("icon_location")) {
				location = itemText;
			} else if (icon.includes("icon_group")) {
				playerCount = numberFrom(itemText);
			} else if (item.querySelector(".fi-list-thumbnails")) {
				registrationStatus = itemText;
			} else if (icon.includes("icon_speech")) {
				comments = itemText;
			}
		}

		const range = parseDateRange(startLabel, dateFormat);
		const startAt = parseDateTime(startLabel, dateFormat);

		if (range.start && range.end) {
			competitions.push({
				...base,
				itemType: "league",
				startAt: range.start,
				endAt: range.end,
				playerCount,
				comments,
			});
			continue;
		}

		competitions.push({
			...base,
			itemType: "event",
			startAt,
			startLabel,
			course,
			location,
			playerCount,
			registrationStatus,
			comments,
		});
	}

	return competitions;
}

function parseCompetitionRows(
	doc: Document,
	baseUrl: string,
	dateFormat: Parameters<typeof parseDateTime>[1],
): CompetitionListItem[] {
	const rows = Array.from(
		doc.querySelectorAll("table.table-list tbody tr, tr[onclick]"),
	);
	const competitions: CompetitionListItem[] = [];

	for (const row of rows) {
		const cells = tableCells(row);
		if (cells.length < 5) continue;

		const onclick = row.getAttribute("onclick") ?? "";
		const id = onclick.match(/\/(\d+)/)?.[1];
		if (!id) continue;

		const name = text(cells[0]?.querySelector("b"));
		if (!name) continue;

		const startLabel = text(cells[1]);
		const range = parseDateRange(startLabel, dateFormat);
		const divisions = Array.from(cells[5]?.querySelectorAll(".league") ?? [])
			.map((item) => text(item))
			.filter(
				(item) =>
					item && !/^\d{1,2}:\d{2}(?::\d{2})?$/.test(item),
			);

		const base = {
			id,
			name,
			url: absoluteUrl(`/${id}`, baseUrl) ?? `/${id}`,
			type: text(cells[2]) || undefined,
			course: text(cells[3]) || undefined,
			location: textExcluding(cells[0], "b") || undefined,
			playerCount: numberFrom(text(cells[4])),
			divisions: divisions.length > 0 ? divisions : undefined,
			comments: text(cells[6]) || undefined,
		};

		if (range.start && range.end) {
			competitions.push({
				...base,
				itemType: "league",
				startAt: range.start,
				endAt: range.end,
			});
			continue;
		}

		competitions.push({
			...base,
			itemType: "event",
			startLabel,
			startAt: parseDateTime(startLabel, dateFormat),
			registrationStatus: text(cells[7]) || undefined,
		});
	}

	return competitions;
}
