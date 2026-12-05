import type { MetrixClient, QueryParams } from "../client";
import {
	absoluteUrl,
	idFromHref,
	numberFrom,
	parsePagination,
	tableBodyRows,
	tableCells,
	text,
} from "../dom";
import type {
	ClubListPage,
	ClubRatingFilters,
	ClubSearchFilters,
	ClubStatisticsPage,
} from "../types";

export class ClubsResource {
	constructor(private readonly client: MetrixClient) {}

	async search(filters: ClubSearchFilters = {}): Promise<ClubListPage> {
		const body = await this.client.getText(
			"clubs_server.php",
			toSearchParams(filters),
		);
		const doc = this.client.parseFragment(body);
		const cards = doc.querySelectorAll("#club_list a.gridlist");
		const list = cards.length > 0 ? cards : doc.querySelectorAll("a.gridlist");

		return {
			clubs: Array.from(list).reduce<ClubListPage["clubs"]>(
				(clubs, card) => {
					const section = card.querySelector("section");
					const href = card.getAttribute("href");
					const id = idFromHref(href, "club");
					const name = text(section?.querySelector("h2"));
					if (!section || !id || !name) return clubs;

					let location: string | undefined;
					let memberCount: number | undefined;
					let association: string | undefined;

					for (const item of Array.from(
						section.querySelectorAll(".metadata-list li"),
					)) {
						const icon =
							item.querySelector("use")?.getAttribute("xlink:href") ??
							item.querySelector("use")?.getAttribute("href") ??
							"";
						const itemText = text(item);

						if (icon.includes("icon_location")) {
							location = itemText;
						} else if (icon.includes("icon_group")) {
							memberCount = numberFrom(itemText);
						} else if (item.querySelector(".fi-results-demographics")) {
							association =
								itemText.replace(/^[^:]+:\s*/, "").trim() || undefined;
						}
					}

					const locationParts = location
						?.split(",")
						.map((part) => part.trim())
						.filter(Boolean);

					clubs.push({
						id,
						name,
						subtitle: text(section.querySelector("h3")) || undefined,
						logoUrl: absoluteUrl(
							section.querySelector("img.visual-identifier")?.getAttribute("src"),
							this.client.baseUrl,
						),
						location,
						country: locationParts?.[0],
						city:
							locationParts && locationParts.length > 1
								? locationParts.at(-1)
								: undefined,
						memberCount,
						association,
						url: absoluteUrl(href, this.client.baseUrl) ?? href ?? `/club/${id}`,
					});
					return clubs;
				},
				[],
			),
			pagination: parsePagination(doc),
		};
	}

	async join(id: string): Promise<string> {
		const response = await this.client.postForm(
			"?u=club_join",
			{ SendNotification: "Send notification" },
			{ ClubID: id },
		);
		return response.text();
	}

	async statistics(): Promise<ClubStatisticsPage> {
		const doc = await this.client.getDocument("?u=clubs_rating");
		return { clubs: parseClubRatingTable(doc) };
	}

	async rating(filters: ClubRatingFilters = {}): Promise<ClubStatisticsPage> {
		const body = await this.client.getText("clubs_rating_server.php", {
			name: filters.name,
			countrycode: filters.countryCode,
		});
		return { clubs: parseClubRatingTable(this.client.parseFragment(body)) };
	}
}

function parseClubRatingTable(doc: Document): ClubStatisticsPage["clubs"] {
	const table = doc.querySelector("#crt") ?? doc.querySelector("table.data");
	if (!table) return [];

	return tableBodyRows(table).reduce<ClubStatisticsPage["clubs"]>(
		(clubs, row) => {
			const cells = tableCells(row);
			if (cells.length < 3) return clubs;
			const anchor = cells[1]?.querySelector("a");
			const name = text(anchor) || text(cells[1]);
			if (!name) return clubs;
			clubs.push({
				position: text(cells[0]),
				clubId: idFromHref(anchor?.getAttribute("href"), "club"),
				name,
				members: numberFrom(text(cells[2])),
				men: numberFrom(text(cells[3])),
				women: numberFrom(text(cells[4])),
				eventsOrganized: numberFrom(text(cells[5])),
				roundsPerMember: numberFrom(text(cells[6])),
				quickRating: numberFrom(text(cells[7])),
				averageRating: numberFrom(text(cells[8])),
			});
			return clubs;
		},
		[],
	);
}

function toSearchParams(filters: ClubSearchFilters): QueryParams {
	return {
		name: filters.name,
		country_code: filters.countryCode,
		association_id: filters.association,
		my: filters.my ? "true" : undefined,
		from: filters.from ?? 1,
		to: filters.to ?? 30,
	};
}
