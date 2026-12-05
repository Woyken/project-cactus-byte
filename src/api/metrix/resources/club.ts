import { MetrixError, type MetrixClient } from "../client";
import {
	absoluteUrl,
	idFromHref,
	numberFrom,
	parseDateTime,
	parsePagination,
	tableBodyRows,
	tableCells,
	text,
} from "../dom";
import type {
	ClubActivityItem,
	ClubDetail,
	ClubEvent,
	ClubEventsPage,
	ClubMember,
} from "../types";

export interface ClubGetOptions {
	from?: number;
	to?: number;
}

export class ClubResource {
	constructor(private readonly client: MetrixClient) {}

	async get(id: string, options: ClubGetOptions = {}): Promise<ClubDetail> {
		const clubId = normalizeClubId(id);
		const doc = await this.client.getDocument(`/club/${clubId}`, {
			from: options.from,
			to: options.to,
		});
		return parseClubDetail(doc, clubId, this.client.baseUrl);
	}

	async activity(id: string): Promise<ClubActivityItem[]> {
		const clubId = normalizeClubId(id);
		const url = this.client.url("?u=club_activity", { id: clubId });
		const doc = await this.client.getDocument("?u=club_activity", {
			id: clubId,
		});
		this.client.assertSignedIn(doc, url);
		const dateFormat = await this.client.ensureDateFormat();
		return parseClubActivity(doc, dateFormat);
	}

	async events(id: string): Promise<ClubEventsPage> {
		const clubId = normalizeClubId(id);
		const url = this.client.url("?u=club_events", { id: clubId });
		const doc = await this.client.getDocument("?u=club_events", {
			id: clubId,
		});
		this.client.assertSignedIn(doc, url);
		const dateFormat = await this.client.ensureDateFormat();
		return parseClubEvents(doc, dateFormat);
	}
}

function parseClubActivity(
	doc: Document,
	dateFormat: Parameters<typeof parseDateTime>[1],
): ClubActivityItem[] {
	return Array.from(
		doc.querySelectorAll("table.list-table tr[data-name]"),
	).reduce<ClubActivityItem[]>((items, row) => {
		const playerAnchor = row.querySelector("a[href*='/player/']");
		const eventAnchor = row.querySelector(
			'a[href]:not([href*="/player/"])',
		);
		const dateLabel = text(row.querySelector(".competition-date"));
		const locationText = text(row.querySelector(".competition-location"));
		const playerName = text(playerAnchor);
		const eventName =
			row.getAttribute("data-eventname") ||
			text(eventAnchor?.querySelector("b")) ||
			text(eventAnchor) ||
			"";
		if (!playerName || !eventName) return items;

		items.push({
			playerId: idFromHref(playerAnchor?.getAttribute("href"), "player"),
			playerName,
			eventId: idFromHref(eventAnchor?.getAttribute("href"), "competition"),
			eventName,
			date: parseDateTime(dateLabel, dateFormat) ?? (dateLabel || undefined),
			course:
				locationText.replace(dateLabel, "").trim() || undefined,
		});
		return items;
	}, []);
}

function parseClubEvents(
	doc: Document,
	dateFormat: Parameters<typeof parseDateTime>[1],
): ClubEventsPage {
	const tables = Array.from(doc.querySelectorAll("table.data"));
	const upcomingTable = tables[0];
	const pastTable = tables[1];

	const upcoming = upcomingTable
		? tableBodyRows(upcomingTable).reduce<ClubEvent[]>((events, row) => {
				const cells = tableCells(row);
				if (cells.length < 2) return events;
				const anchor = cells[1]?.querySelector("a");
				const eventName = text(anchor);
				if (!eventName) return events;
				events.push({
					date: parseDateTime(text(cells[0]), dateFormat),
					eventId: idFromHref(
						anchor?.getAttribute("href"),
						"competition",
					),
					eventName,
					type: text(cells[2]) || undefined,
					registrationStatus: text(cells[3]) || undefined,
					registrants: numberFrom(text(cells[4])),
				});
				return events;
			}, [])
		: [];

	const past = pastTable
		? tableBodyRows(pastTable).reduce<ClubEvent[]>((events, row) => {
				const cells = tableCells(row);
				if (cells.length < 2) return events;
				const anchor = cells[1]?.querySelector("a");
				const eventName = text(anchor);
				if (!eventName) return events;
				events.push({
					date: parseDateTime(text(cells[0]), dateFormat),
					eventId: idFromHref(
						anchor?.getAttribute("href"),
						"competition",
					),
					eventName,
					players: numberFrom(text(cells[2])),
					bestResult: text(cells[3]) || undefined,
				});
				return events;
			}, [])
		: [];

	return { upcoming, past };
}

function normalizeClubId(id: string): string {
	const trimmed = id.trim();
	if (/^\d+$/.test(trimmed)) return trimmed;
	const match = trimmed.match(/(?:^|\/)club\/(\d+)/i);
	if (match) return match[1];
	const generic = trimmed.match(/(?:^|\/)(\d+)(?:$|[/?&#])/);
	if (generic) return generic[1];
	throw new MetrixError(`Invalid club id: ${id}`);
}

function parseClubDetail(
	doc: Document,
	id: string,
	baseUrl: string,
): ClubDetail {
	const header =
		doc.querySelector("#main-header") ?? doc.querySelector(".main-header");

	let location: string | undefined;
	let memberCount: number | undefined;
	let association: string | undefined;

	for (const item of Array.from(header?.querySelectorAll("li") ?? [])) {
		const icon =
			item.querySelector("use")?.getAttribute("xlink:href") ??
			item.querySelector("use")?.getAttribute("href") ??
			"";
		const itemText = text(item);

		if (icon.includes("icon_location")) {
			location = itemText.replace(/^[^:]+:\s*/, "").trim() || undefined;
		} else if (icon.includes("icon_group")) {
			memberCount = numberFrom(itemText);
		} else if (item.querySelector(".fi-results-demographics")) {
			association = itemText.replace(/^[^:]+:\s*/, "").trim() || undefined;
		}
	}

	const locationParts = location
		?.split(",")
		.map((part) => part.trim())
		.filter(Boolean);

	return {
		id,
		name: text(doc.querySelector("h1")),
		location,
		country: locationParts?.[0],
		city:
			locationParts && locationParts.length > 1
				? locationParts.at(-1)
				: undefined,
		memberCount,
		association,
		pagination: parsePagination(doc),
		members: Array.from(
			doc.querySelectorAll("#club_members a.gridlist"),
		).reduce<ClubMember[]>((members, card) => {
			const section = card.querySelector("section");
			const playerId = idFromHref(card.getAttribute("href"), "player");
			const name = text(section?.querySelector("h2"));
			if (!section || !playerId || !name) return members;

			let rating: number | undefined;
			let pdgaNumber: string | undefined;
			let associationStatus: string | undefined;
			const metadata: string[] = [];

			for (const item of Array.from(
				section.querySelectorAll(".metadata-list li"),
			)) {
				const itemText = text(item);
				if (!itemText) continue;
				metadata.push(itemText);

				const ratingMatch = itemText.match(/Rating:\s*(-?\d+)/i);
				if (ratingMatch) {
					rating = numberFrom(ratingMatch[1]);
					continue;
				}

				const pdgaMatch = itemText.match(/PDGA#?\s*(\d+)/i);
				if (pdgaMatch) {
					pdgaNumber = pdgaMatch[1];
					continue;
				}

				associationStatus = itemText;
			}

			members.push({
				id: playerId,
				name,
				photoUrl: absoluteUrl(
					section.querySelector("img.visual-identifier")?.getAttribute("src"),
					baseUrl,
				),
				rating,
				pdgaNumber,
				associationStatus,
				metadata,
			});
			return members;
		}, []),
	};
}
