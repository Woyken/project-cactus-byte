import { MetrixError, type MetrixClient } from "../client";
import {
	absoluteUrl,
	attr,
	idFromHref,
	numberFrom,
	parseDateTime,
	parsePagination,
	tableBodyRows,
	tableCells,
	text,
} from "../dom";
import type {
	PlayerAccuracy,
	PlayerActivity,
	PlayerProfile,
	PlayerProfileStat,
	PlayerProfileStatGroup,
	PlayerRankingFilters,
	PlayerRankingItem,
	PlayerRankingPage,
	PlayerRatingHistory,
	PlayerRatingPoint,
	PlayerSearchItem,
	PlayerCourseScore,
	PlayerSearchPage,
	PdgaLookup,
} from "../types";

export class PlayerResource {
	constructor(private readonly client: MetrixClient) {}

	async get(id: string): Promise<PlayerProfile> {
		const playerId = normalizePlayerId(id);
		const url = this.client.url(`/player/${playerId}`);
		const doc = await this.client.getDocument(`/player/${playerId}`);
		this.client.assertSignedIn(doc, url);
		const dateFormat = await this.client.ensureDateFormat();
		return parsePlayerProfile(doc, playerId, dateFormat);
	}

	async me(): Promise<PlayerProfile> {
		const url = this.client.url("?u=mystat");
		const doc = await this.client.getDocument("?u=mystat");
		this.client.assertSignedIn(doc, url);
		const playerId =
			attr(doc.querySelector("#id_user_id"), "value") ??
			idFromHref(
				doc.querySelector(".profile-stat a[href*='/player/']")?.getAttribute("href"),
				"player",
			) ??
			"";
		const dateFormat = await this.client.ensureDateFormat();
		return parsePlayerProfile(doc, playerId, dateFormat);
	}

	async ratingHistory(
		id: string,
		courseId?: string,
	): Promise<PlayerRatingHistory> {
		const playerId = normalizePlayerId(id);
		const raw = await this.client.getJson<
			Array<Array<[number, number, string]> | undefined>
		>("mystat_server_rating.php", {
			user_id: playerId,
			other: 1,
			course_id: courseId ?? 0,
		});

		return {
			quickRating: normalizePoints(raw[0]),
			metrixRating: normalizePoints(raw[1]),
			courseRating: normalizePoints(raw[2]),
		};
	}

	async courseScores(
		id: string,
		courseId: string,
		type: string | number = "0",
	): Promise<PlayerCourseScore[]> {
		const playerId = normalizePlayerId(id);
		const raw = await this.client.getJson<Array<[number, number]>>(
			"mystat_server.php",
			{
				user_id: playerId,
				course_id: courseId,
				type,
			},
		);
		return raw.reduce<PlayerCourseScore[]>((scores, pair) => {
			if (!Array.isArray(pair)) return scores;
			const timestamp = Number(pair[0]);
			const score = Number(pair[1]);
			if (!Number.isFinite(timestamp) || !Number.isFinite(score)) {
				return scores;
			}
			scores.push({ date: new Date(timestamp).toISOString(), score });
			return scores;
		}, []);
	}

	async activity(id: string): Promise<PlayerActivity[]> {
		const playerId = normalizePlayerId(id);
		const raw = await this.client.getJson<
			Array<{
				name?: string;
				data?: Array<[string, number]>;
			}>
		>("player_stat_activity_server.php", { UserID: playerId });

		return raw.map((item) => ({
			year: String(item.name ?? ""),
			months: (item.data ?? []).map(([month, count]) => ({
				month: String(month),
				count: Number(count),
			})),
		}));
	}

	async accuracy(id: string): Promise<PlayerAccuracy[]> {
		const playerId = normalizePlayerId(id);
		const raw = await this.client.getJson<
			Record<string, Record<string, number>>
		>("player_stat_accuracy_server.php", { UserID: playerId });

		return Object.entries(raw).map(([window, values]) => ({
			window,
			better: Number(values.Better ?? 0),
			birdie: Number(values.Birdie ?? 0),
			par: Number(values.Par ?? 0),
			bogey: Number(values.Bogey ?? 0),
			worse: Number(values.Worse ?? 0),
			outOfBounds: Number(values.OB ?? 0),
		}));
	}

	async search(query: string): Promise<PlayerSearchPage> {
		const doc = await this.client.getDocument("find_user_server.php", {
			value: query,
		});
		return parsePlayerSearch(doc, this.client.baseUrl);
	}

	async top(filters: PlayerRankingFilters = {}): Promise<PlayerRankingPage> {
		const params = {
			value: filters.value,
			country_code: filters.countryCode,
			gender: filters.gender,
			age: filters.age,
			club: filters.clubId,
			from: filters.from,
			to: filters.to,
		};
		const url = this.client.url("?u=stat_top100", params);
		const doc = await this.client.getDocument("?u=stat_top100", params);
		this.client.assertSignedIn(doc, url);
		return parsePlayerRanking(doc);
	}

	async areas(countryCode: string): Promise<string[]> {
		const raw = await this.client.getJson<unknown>("api_internal.php", {
			content: "user_area_list",
			country_code: countryCode,
		});
		return toStringList(raw);
	}

	async cities(countryCode: string, area: string): Promise<string[]> {
		const raw = await this.client.getJson<unknown>("api_internal.php", {
			content: "user_city_list",
			country_code: countryCode,
			area,
		});
		return toStringList(raw);
	}

	async pdgaLookup(pdga: string): Promise<PdgaLookup> {
		const raw = await this.client.getJson<Record<string, unknown>>(
			"register_pdga_live_update_server.php",
			{ pdga },
		);
		return {
			rating: numberFrom(raw.rating as string | number),
			membershipStatus: raw.PDGAMembershipStatus
				? String(raw.PDGAMembershipStatus)
				: undefined,
			officialStatus: raw.official_status
				? String(raw.official_status)
				: undefined,
			officialExpirationDate:
				raw.official_expiration_date === null
					? null
					: raw.official_expiration_date === undefined
						? undefined
						: String(raw.official_expiration_date),
		};
	}

	async follow(id: string, follow = true): Promise<string> {
		const playerId = normalizePlayerId(id);
		const params = {
			...(follow ? { follow: playerId } : { unfollow: playerId }),
			r: Date.now(),
		};
		const url = this.client.url("user_follow.php", params);
		const text = await this.client.getText("user_follow.php", params);
		this.client.assertNotLoginPage(text, url);
		return text;
	}
}

function toStringList(raw: unknown): string[] {
	return Array.isArray(raw)
		? raw
				.map((item) => String(item).trim())
				.filter((item) => item.length > 0)
		: [];
}

function parsePlayerSearch(doc: Document, baseUrl: string): PlayerSearchPage {
	return {
		players: Array.from(doc.querySelectorAll("a.gridlist")).reduce<
			PlayerSearchItem[]
		>((players, card) => {
			const href = card.getAttribute("href");
			const id = idFromHref(href, "player");
			const section = card.querySelector("section");
			const name = text(section?.querySelector("h2"));
			if (!id || !name) return players;

			let nickname: string | undefined;
			let rating: number | undefined;

			for (const item of Array.from(
				section?.querySelectorAll(".metadata-list li") ?? [],
			)) {
				const value = text(item.querySelector("b"));

				if (value && /^[+-]?\d+(?:\.\d+)?$/.test(value)) {
					if (rating === undefined) rating = numberFrom(value);
				} else if (value && !nickname) {
					nickname = value;
				}
			}

			players.push({
				id,
				name,
				url: absoluteUrl(href, baseUrl) ?? href ?? `/player/${id}`,
				nickname,
				rating,
			});
			return players;
		}, []),
	};
}

function parsePlayerRanking(doc: Document): PlayerRankingPage {
	const table =
		doc.querySelector("#players_list table") ?? doc.querySelector("table");
	const rows = table
		? Array.from(table.querySelectorAll("tr")).filter((row) =>
				tableCells(row).some((cell) => cell.tagName === "TD"),
			)
		: [];

	return {
		rankings: rows.reduce<PlayerRankingItem[]>((rankings, row) => {
			const cells = tableCells(row);
			if (cells.length < 2) return rankings;
			const anchor = cells[1]?.querySelector("a");
			const name = text(anchor) || text(cells[1]);
			if (!name) return rankings;
			rankings.push({
				position: text(cells[0]),
				playerId: idFromHref(anchor?.getAttribute("href"), "player"),
				name,
				metrixRating: numberFrom(text(cells[2])),
				quickRating: numberFrom(text(cells[3])),
			});
			return rankings;
		}, []),
		pagination: parsePagination(doc),
	};
}

function normalizePlayerId(id: string): string {
	const trimmed = id.trim();
	if (/^\d+$/.test(trimmed)) return trimmed;
	const match = trimmed.match(/(?:^|\/)player\/(\d+)/i);
	if (match) return match[1];
	const generic = trimmed.match(/(?:^|\/)(\d+)(?:$|[/?&#])/);
	if (generic) return generic[1];
	throw new MetrixError(`Invalid player id: ${id}`);
}

function normalizePoints(
	points: Array<[number, number, string]> | undefined,
): PlayerRatingPoint[] {
	if (!Array.isArray(points)) return [];
	return points.reduce<PlayerRatingPoint[]>((entries, point) => {
		if (!Array.isArray(point) || point.length < 2) return entries;
		const timestamp = Number(point[0]);
		const value = Number(point[1]);
		if (!Number.isFinite(timestamp) || !Number.isFinite(value)) {
			return entries;
		}
		entries.push({
			timestamp,
			value,
			label: String(point[2] ?? ""),
		});
		return entries;
	}, []);
}

function parsePlayerProfile(
	doc: Document,
	id: string,
	dateFormat: Parameters<typeof parseDateTime>[1],
): PlayerProfile {
	const statGroups = Array.from(doc.querySelectorAll(".profile-stats-block")).map(
		parseStatGroup,
	);
	const basic = statGroups[0]?.items ?? [];
	const rank = statGroups[1]?.items ?? [];
	const clubItems = statGroups[2]?.items ?? [];
	const countryFlag = doc
		.querySelector(".profile-stat img[src*='/gfx/flags/']")
		?.getAttribute("src");
	const countryCode = countryFlag?.match(/\/gfx\/flags\/([a-z]{2})\.png/i)?.[1];

	const clubs = clubItems.reduce<PlayerProfile["clubs"]>((entries, item) => {
		const clubId = item.href?.match(/club=(\d+)/i)?.[1];
		if (!clubId) return entries;
		entries.push({ id: clubId, name: item.label, value: item.value });
		return entries;
	}, []);
	const associationStatus = clubItems.find((item) => !item.href)?.value;

	const ratingHistory = parseRatingHistory(doc, dateFormat);
	const pdgaValue = basic[3]?.value;

	return {
		id,
		name: text(doc.querySelector(".profile-name h1")),
		rating: numberFrom(text(doc.querySelector(".metrix-rating span"))),
		country: basic[0]?.value,
		countryCode,
		gender: basic[1]?.value,
		pdgaNumber: pdgaValue && pdgaValue !== "-" ? pdgaValue : undefined,
		ranks: {
			overall: numberFrom(rank[0]?.value),
			overallMale: numberFrom(rank[1]?.value),
			country: numberFrom(rank[2]?.value),
			countryMale: numberFrom(rank[3]?.value),
		},
		clubs,
		associationStatus,
		statGroups,
		ratingHistory: ratingHistory.entries,
		averageCourseRating: ratingHistory.averageCourseRating,
		averageRating: ratingHistory.averageRating,
	};
}

function parseStatGroup(block: Element): PlayerProfileStatGroup {
	const label =
		text(
			Array.from(block.children).find((child) => child.tagName === "LABEL"),
		) || "";
	const items = Array.from(block.querySelectorAll(".profile-stat")).map(
		(stat): PlayerProfileStat => {
			const valueNode = stat.querySelector("b");
			return {
				label: text(stat.querySelector("label")),
				value: text(valueNode),
				href: valueNode?.querySelector("a")?.getAttribute("href") ?? undefined,
			};
		},
	);

	return { label, items };
}

function parseRatingHistory(
	doc: Document,
	dateFormat: Parameters<typeof parseDateTime>[1],
): {
	entries: PlayerProfile["ratingHistory"];
	averageCourseRating?: number;
	averageRating?: number;
} {
	const table = doc.querySelector("table.data");
	if (!table) return { entries: [] };

	const entries = tableBodyRows(table).reduce<PlayerProfile["ratingHistory"]>(
		(rows, row) => {
			const cells = tableCells(row);
			if (cells.length < 9) return rows;

			const competitionAnchor = cells[1].querySelector("a");
			const courseAnchor = cells[3].querySelector("a");
			const competitionName = text(competitionAnchor) || text(cells[1]);
			const result = numberFrom(text(cells[5]));
			if (!competitionName && result === undefined) return rows;

			rows.push({
				position: numberFrom(text(cells[0])),
				competitionId: idFromHref(
					competitionAnchor?.getAttribute("href"),
					"competition",
				),
				competitionName,
				date: parseDateTime(text(cells[2]), dateFormat),
				courseId: idFromHref(
					courseAnchor?.getAttribute("href"),
					"course",
				),
				courseName: text(courseAnchor) || text(cells[3]) || undefined,
				playerCount: numberFrom(text(cells[4])),
				result,
				courseRating: numberFrom(text(cells[6])),
				diff: numberFrom(text(cells[7])),
				calculatedRating: numberFrom(text(cells[8])),
			});
			return rows;
		},
		[],
	);

	const totalRow = tableBodyRows(table).find((row) =>
		row.querySelector(".total"),
	);
	const totalCells = totalRow ? tableCells(totalRow) : [];

	return {
		entries,
		averageCourseRating: numberFrom(text(totalCells[6])),
		averageRating: numberFrom(text(totalCells[8])),
	};
}
