import type { MetrixClient, QueryParams } from "../client";
import {
	absoluteUrl,
	decodeHtmlEntities,
	idFromHref,
	numberFrom,
	parseOptionList,
	parsePagination,
	tableBodyRows,
	tableCells,
	text,
} from "../dom";
import type {
	CourseDifficultyFilters,
	CourseDifficultyPage,
	CourseHeatmap,
	CourseListPage,
	CourseMapItem,
	CourseOption,
	CourseRoundsStat,
	CourseRoundsStatsFilters,
	CourseRoundsStatsPage,
	CourseSearchFilters,
	CourseUsageFilters,
	CourseUsagePage,
} from "../types";

const MAP_MARKER = "<---map--->";

export class CoursesResource {
	constructor(private readonly client: MetrixClient) {}

	async search(
		filters: CourseSearchFilters = {},
	): Promise<CourseListPage> {
		const body = await this.client.getText(
			"courses_server.php",
			toSearchParams(filters),
		);
		const markerIndex = body.indexOf(MAP_MARKER);
		const html = markerIndex >= 0 ? body.slice(0, markerIndex) : body;
		const markerJson =
			markerIndex >= 0 ? body.slice(markerIndex + MAP_MARKER.length) : "";
		const doc = this.client.parseFragment(html);

		return {
			courses: parseCourseCards(doc, this.client.baseUrl),
			markers: parseMarkers(markerJson, this.client.baseUrl),
			pagination: parsePagination(doc),
		};
	}

	async map(filters: CourseSearchFilters = {}): Promise<CourseMapItem[]> {
		const page = await this.search({ ...filters, map: "1" });
		return page.markers;
	}

	async heatmap(filters: CourseSearchFilters = {}): Promise<CourseHeatmap> {
		const raw = await this.client.getJson<unknown>(
			"courses_server_heatmap.php",
			{
				country_code: filters.countryCode,
				area: filters.area,
				year: filters.year,
				month: filters.month,
			},
		);
		return parseHeatmap(raw);
	}

	async states(countryCode?: string): Promise<CourseOption[]> {
		const body = await this.client.getText("api_internal.php", {
			content: "get_course_state_list",
			country_code: countryCode,
		});
		return parseOptionList(this.client.parseFragment(body));
	}

	async areas(
		filters: Pick<CourseSearchFilters, "countryCode" | "state"> = {},
	): Promise<CourseOption[]> {
		const body = await this.client.getText("api_internal.php", {
			content: "get_course_area_list",
			country_code: filters.countryCode,
			state: filters.state,
		});
		return parseOptionList(this.client.parseFragment(body));
	}

	async cities(
		filters: Pick<CourseSearchFilters, "countryCode" | "area"> = {},
	): Promise<CourseOption[]> {
		const body = await this.client.getText("api_internal.php", {
			content: "get_course_city_list",
			country_code: filters.countryCode,
			area: filters.area,
		});
		return parseOptionList(this.client.parseFragment(body));
	}

	async countryCodeFromIso3(iso3: string): Promise<string> {
		const body = await this.client.getText("api_internal.php", {
			content: "get_country_code_from_iso3",
			iso3,
		});
		return body.trim();
	}

	async activePlayers(courseId: string): Promise<number> {
		const body = await this.client.getText("api_internal.php", {
			content: "get_course_active_players",
			course_id: courseId,
		});
		return numberFrom(body) ?? 0;
	}

	async usage(filters: CourseUsageFilters = {}): Promise<CourseUsagePage> {
		const doc = await this.client.getDocument("?u=courses_top", {
			countrycode: filters.countryCode,
			timespan: filters.timeSpan,
			orderby: filters.orderBy,
		});
		return parseUsage(doc);
	}

	async roundsStats(
		filters: CourseRoundsStatsFilters = {},
	): Promise<CourseRoundsStatsPage> {
		const body = await this.client.getText("stat_rounds_server.php", {
			country_code: filters.countryCode,
			area: filters.area,
			year: filters.year,
			month: filters.month,
		});
		return parseRoundsStats(this.client.parseFragment(body));
	}

	async difficulty(
		filters: CourseDifficultyFilters = {},
	): Promise<CourseDifficultyPage> {
		const doc = await this.client.getDocument("?u=courses_difficulty", {
			countrycode: filters.countryCode,
		});
		return parseDifficulty(doc);
	}
}

function toSearchParams(filters: CourseSearchFilters): QueryParams {
	return {
		name: filters.name,
		country_code: filters.countryCode,
		state: filters.state,
		area: filters.area,
		city: filters.city,
		map: filters.map,
		status: filters.status,
		my: filters.my ? "true" : undefined,
		lat: filters.lat,
		lng: filters.lng,
		from: filters.from ?? 1,
		to: filters.to ?? 30,
	};
}

function parseCourseCards(doc: Document, baseUrl: string) {
	return Array.from(doc.querySelectorAll("a.gridlist")).reduce<
		CourseListPage["courses"]
	>((courses, card) => {
		const section = card.querySelector("section");
		const href = card.getAttribute("href");
		const id = idFromHref(href, "course");
		const name = text(section?.querySelector("h2"));
		if (!section || !id || !name) return courses;

		let location: string | undefined;
		let baskets: number | undefined;
		let par: number | undefined;
		let length: string | undefined;
		let parRating: number | undefined;

		for (const item of Array.from(
			section.querySelectorAll(".metadata-list li"),
		)) {
			const itemText = text(item);
			const icon =
				item.querySelector("use")?.getAttribute("xlink:href") ??
				item.querySelector("use")?.getAttribute("href") ??
				"";

			if (icon.includes("icon_location")) {
				location = itemText;
			} else if (icon.includes("icon_flag_triangle")) {
				baskets = numberFrom(itemText.match(/Baskets\s*(\d+)/i)?.[1]);
				par = numberFrom(itemText.match(/\bPar\s*(\d+)/i)?.[1]);
				length = itemText.match(/Length\s*([0-9.,]+\s*\w+)/i)?.[1];
				parRating = numberFrom(
					itemText.match(/Par rating\s*(\d+)/i)?.[1],
				);
			}
		}

		const locationParts = location
			?.split(",")
			.map((part) => part.trim())
			.filter(Boolean);

		courses.push({
			id,
			name,
			url: absoluteUrl(href, baseUrl) ?? href ?? `/course/${id}`,
			validUntil: text(section.querySelector(".course-type")) || undefined,
			location,
			country: locationParts?.[0],
			city: locationParts && locationParts.length > 1 ? locationParts.at(-1) : undefined,
			baskets,
			par,
			length,
			parRating,
		});
		return courses;
	}, []);
}

function parseHeatmap(raw: unknown): CourseHeatmap {
	const record =
		raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
	const features = Array.isArray(record.features)
		? record.features.reduce<CourseHeatmap["features"]>((items, entry) => {
				const feature =
					entry && typeof entry === "object"
						? (entry as Record<string, unknown>)
						: {};
				const properties =
					feature.properties && typeof feature.properties === "object"
						? (feature.properties as Record<string, unknown>)
						: undefined;
				const geometry =
					feature.geometry && typeof feature.geometry === "object"
						? (feature.geometry as Record<string, unknown>)
						: undefined;
				const coordinates = geometry?.coordinates;
				if (!properties || !Array.isArray(coordinates)) return items;
				const [longitude, latitude] = coordinates;
				if (typeof longitude !== "number" || typeof latitude !== "number") {
					return items;
				}
				items.push({
					name: String(properties.name ?? ""),
					rounds: Number(properties.rounds ?? 0),
					longitude,
					latitude,
				});
				return items;
			}, [])
		: [];

	return { type: String(record.type ?? "FeatureCollection"), features };
}

function parseUsage(doc: Document): CourseUsagePage {
	const table = doc.querySelector("table.data");
	if (!table) return { courses: [] };

	return {
		courses: tableBodyRows(table).reduce<CourseUsagePage["courses"]>(
			(courses, row) => {
				const cells = tableCells(row);
				if (cells.length < 3) return courses;
				const anchor = cells[1]?.querySelector("a");
				const name = text(anchor) || text(cells[1]);
				if (!name) return courses;
				courses.push({
					position: text(cells[0]),
					courseId: idFromHref(anchor?.getAttribute("href"), "course"),
					name,
					players: numberFrom(text(cells[2])),
					events: numberFrom(text(cells[3])),
					rounds: numberFrom(text(cells[4])),
				});
				return courses;
			},
			[],
		),
	};
}

function parseDifficulty(doc: Document): CourseDifficultyPage {
	const table = doc.querySelector("table.data");
	if (!table) return { courses: [] };

	return {
		courses: tableBodyRows(table).reduce<CourseDifficultyPage["courses"]>(
			(courses, row) => {
				const cells = tableCells(row);
				if (cells.length < 3) return courses;
				const anchor = cells[1]?.querySelector("a");
				const name = text(anchor) || text(cells[1]);
				if (!name) return courses;
				courses.push({
					position: text(cells[0]),
					courseId: idFromHref(anchor?.getAttribute("href"), "course"),
					name,
					parRating: numberFrom(text(cells[2])),
				});
				return courses;
			},
			[],
		),
	};
}

function parseMarkers(json: string, baseUrl: string): CourseMapItem[] {
	const value = json.trim();
	if (!value) return [];

	try {
		const raw = JSON.parse(value) as unknown;
		if (!Array.isArray(raw)) return [];
		return raw.reduce<CourseMapItem[]>((markers, item) => {
			if (!Array.isArray(item) || item.length < 4) return markers;
			const [latitude, longitude, label, id, baskets] = item as [
				number,
				number,
				string,
				string | number,
				number?,
			];
			const courseId = String(id);
			markers.push({
				id: courseId,
				name: decodeHtmlEntities(String(label)).trim(),
				latitude: Number(latitude),
				longitude: Number(longitude),
				baskets: numberFrom(baskets),
				url:
					absoluteUrl(`/course/${courseId}`, baseUrl) ??
					`/course/${courseId}`,
			});
			return markers;
		}, []);
	} catch {
		return [];
	}
}

function parseRoundsStats(doc: Document): CourseRoundsStatsPage {
	const table = doc.querySelector("table");
	if (!table) return { rows: [] };

	const rows: CourseRoundsStat[] = [];
	let total: number | undefined;

	for (const row of Array.from(table.querySelectorAll("tr"))) {
		const cells = Array.from(row.children);
		if (cells.some((cell) => cell.tagName === "TH")) continue;
		if (cells.length < 4) continue;
		rows.push({
			country: text(cells[0]) || undefined,
			area: text(cells[1]) || undefined,
			course: text(cells[2]),
			rounds: numberFrom(text(cells[3])) ?? 0,
		});
	}

	// The total row is emitted as loose <th> children of the table rather than
	// inside a <tr>, so scan the header cells directly.
	const headers = Array.from(table.querySelectorAll("th"));
	const totalIndex = headers.findIndex(
		(cell) => text(cell).toLowerCase() === "total",
	);
	if (totalIndex >= 0) {
		for (let index = totalIndex + 1; index < headers.length; index += 1) {
			const value = numberFrom(text(headers[index]));
			if (value !== undefined) {
				total = value;
				break;
			}
		}
	}
	if (total === undefined) {
		total = numberFrom(text(headers.at(-1)));
	}

	return { rows, total };
}
