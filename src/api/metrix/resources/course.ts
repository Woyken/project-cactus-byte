import { MetrixError, type MetrixClient } from "../client";
import {
	extractJsonVariable,
	findScript,
	numberFrom,
	text,
	textExcluding,
} from "../dom";
import type {
	CourseDetail,
	CourseHole,
	CourseLayout,
	CourseMap,
	CourseRating,
	CourseRoundPoint,
	ThrowsViewer,
} from "../types";
import { parseCourseMap, parseThrowsViewer } from "./throws";

export class CourseResource {
	constructor(private readonly client: MetrixClient) {}

	async get(id: string): Promise<CourseDetail> {
		const courseId = normalizeCourseId(id);
		const doc = await this.client.getDocument(`/course/${courseId}`);
		return parseCourseDetail(doc, courseId);
	}

	async map(id: string): Promise<CourseMap> {
		const courseId = normalizeCourseId(id);
		const raw = await this.client.getJson<unknown>("map/course_map_json.php", {
			ID: courseId,
		});
		return parseCourseMap(raw);
	}

	async rating(id: string): Promise<CourseRating> {
		const courseId = normalizeCourseId(id);
		const raw = await this.client.getJson<unknown>(
			"course_rating_server.php",
			{ course_id: courseId },
		);
		const series = Array.isArray(raw)
			? raw.map((entries) =>
					Array.isArray(entries)
						? entries.reduce<Array<[number, number]>>((points, entry) => {
								if (!Array.isArray(entry) || entry.length < 2) return points;
								const rating = Number(entry[0]);
								const score = Number(entry[1]);
								if (Number.isFinite(rating) && Number.isFinite(score)) {
									points.push([rating, score]);
								}
								return points;
							}, [])
						: [],
				)
			: [];
		return { series };
	}

	async throws(id: string): Promise<ThrowsViewer> {
		const courseId = normalizeCourseId(id);
		const raw = await this.client.getJson<unknown>("throws_viewer_server.php", {
			courseId,
		});
		return parseThrowsViewer(raw);
	}

	async follow(id: string, follow = true): Promise<string> {
		const courseId = normalizeCourseId(id);
		const params = {
			...(follow ? { follow: courseId } : { unfollow: courseId }),
			r: Date.now(),
		};
		const url = this.client.url("course_follow.php", params);
		const text = await this.client.getText("course_follow.php", params);
		this.client.assertNotLoginPage(text, url);
		return text;
	}
}

function normalizeCourseId(id: string): string {
	const trimmed = id.trim();
	if (/^\d+$/.test(trimmed)) return trimmed;
	const match = trimmed.match(/(?:^|\/)course\/(\d+)/i);
	if (match) return match[1];
	const generic = trimmed.match(/(?:^|\/)(\d+)(?:$|[/?&#])/);
	if (generic) return generic[1];
	throw new MetrixError(`Invalid course id: ${id}`);
}

function parseCourseDetail(doc: Document, id: string): CourseDetail {
	const title = doc.querySelector("h1");
	const name = text(title?.querySelector("a")) || text(title);
	const layouts = parseLayouts(title, id);
	const header = doc.querySelector("#main-header") ?? doc.querySelector(".main-header");

	let location: string | undefined;
	let baskets: number | undefined;
	let par: number | undefined;
	let length: string | undefined;
	let parRating: number | undefined;
	let weather: string | undefined;
	let activePlayers: CourseDetail["activePlayers"];

	for (const item of Array.from(header?.querySelectorAll("li") ?? [])) {
		const icon =
			item.querySelector("use")?.getAttribute("xlink:href") ??
			item.querySelector("use")?.getAttribute("href") ??
			"";
		const itemText = text(item);

		if (icon.includes("icon_location")) {
			location = textExcluding(item, ".text-dark-gray").trim() || undefined;
		} else if (icon.includes("icon_length")) {
			baskets = numberFrom(itemText.match(/Baskets:\s*(\d+)/i)?.[1]);
			par = numberFrom(itemText.match(/\bPar:\s*(\d+)/i)?.[1]);
			length = itemText.match(/Length:\s*([0-9.,]+\s*\w+)/i)?.[1];
			parRating = numberFrom(itemText.match(/PAR rating:\s*(\d+)/i)?.[1]);
		} else if (item.querySelector(".fi-flag") || icon === "#icon_flag") {
			weather = textExcluding(item, ".text-dark-gray").trim() || undefined;
		} else if (item.querySelector(".fi-info") || icon === "#icon_info") {
			const count = numberFrom(itemText.match(/(\d+)\s*\(/)?.[1]);
			const percent = numberFrom(itemText.match(/\((\d+)%/)?.[1]);
			if (count !== undefined) {
				activePlayers = {
					count,
					percentOfUsual: percent,
					label: textExcluding(item, ".text-dark-gray").trim(),
				};
			}
		}
	}

	const script = findScript(doc, "chartData2");
	const scriptText = script?.textContent ?? "";
	const rawHoles = extractJsonVariable(scriptText, "chartData2");
	const holes = parseHoles(rawHoles);

	const locationParts = location
		?.split(",")
		.map((part) => part.trim())
		.filter(Boolean);

	return {
		id,
		name,
		layoutId: id,
		layouts,
		location,
		country: locationParts?.[0],
		city: locationParts
			? locationParts.length > 3
				? locationParts.at(-2)
				: locationParts.length > 1
					? locationParts.at(-1)
					: undefined
			: undefined,
		baskets,
		par,
		length,
		parRating,
		weather,
		activePlayers,
		holes,
		rounds: parseRounds(extractJsonVariable(scriptText, "chartData")),
		heatmap: parseHeatmap(extractJsonVariable(scriptText, "heatmapData")),
	};
}

function parseLayouts(title: Element | null, currentId: string): CourseLayout[] {
	const anchors = Array.from(
		title?.querySelectorAll(".button-group-inline a") ?? [],
	);
	if (anchors.length === 0) {
		return [{ id: currentId, label: "", active: true }];
	}

	return anchors.reduce<CourseLayout[]>((layouts, anchor) => {
		const href = anchor.getAttribute("href") ?? "";
		const id = href.match(/\/course\/(\d+)/i)?.[1];
		if (!id) return layouts;
		layouts.push({
			id,
			label: text(anchor),
			active: id === currentId,
		});
		return layouts;
	}, []);
}

function parseHoles(raw: unknown): CourseHole[] {
	if (!raw || typeof raw !== "object") return [];

	return Object.entries(raw as Record<string, Record<string, unknown>>).reduce<
		CourseHole[]
	>((holes, [hole, values]) => {
		if (!values || typeof values !== "object") return holes;
		const value = (key: string) => numberFrom(values[key] as string | number);
		const eagle = value("-2");
		const albatross = value("-3");

		holes.push({
			hole: Number(hole),
			teePar: value("TeePar"),
			average: value("AVG"),
			birdieOrBetterPercent: value("BOB"),
			parPercent: value("PAR"),
			bogeyOrWorsePercent: value("BOW"),
			eagleOrBetterPercent:
				eagle === undefined && albatross === undefined
					? undefined
					: (eagle ?? 0) + (albatross ?? 0),
			birdiePercent: value("-1"),
			parSharePercent: value("0"),
			bogeyPercent: value("1"),
			doubleBogeyPercent: value("2"),
			tripleBogeyPercent: value("3"),
			raw: Object.fromEntries(
				Object.entries(values).map(([key, entry]) => [
					key,
					typeof entry === "number" ? entry : String(entry),
				]),
			),
		});
		return holes;
	}, []);
}

function parseRounds(raw: unknown): CourseRoundPoint[] {
	if (!raw || typeof raw !== "object") return [];
	const byTimestamp = new Map<number, CourseRoundPoint>();

	for (const [key, points] of Object.entries(
		raw as Record<string, unknown>,
	)) {
		if (!Array.isArray(points)) continue;
		for (const point of points) {
			if (!Array.isArray(point) || point.length < 2) continue;
			const timestamp = Number(point[0]);
			const value = Number(point[1]);
			if (!Number.isFinite(timestamp) || !Number.isFinite(value)) continue;
			const entry =
				byTimestamp.get(timestamp) ??
				({
					timestamp,
					unique: 0,
					training: 0,
					competition: 0,
				} satisfies CourseRoundPoint);
			if (key === "Unique") entry.unique = value;
			else if (key === "Training") entry.training = value;
			else if (key === "Competition") entry.competition = value;
			byTimestamp.set(timestamp, entry);
		}
	}

	return Array.from(byTimestamp.values()).sort(
		(left, right) => left.timestamp - right.timestamp,
	);
}

function parseHeatmap(raw: unknown): [number, number, number][] | undefined {
	if (!Array.isArray(raw)) return undefined;
	const points = raw.filter(
		(item): item is [number, number, number] =>
			Array.isArray(item) &&
			item.length === 3 &&
			item.every((value) => typeof value === "number"),
	);
	return points.length > 0 ? points : undefined;
}
