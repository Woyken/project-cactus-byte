import { MetrixError, type MetrixClient } from "../client";
import { absoluteUrl, numberFrom, parseDateTime, text } from "../dom";
import type {
	BagtagDetail,
	BagtagFilters,
	BagtagHistory,
	BagtagListPage,
	BagtagOwner,
} from "../types";

export class BagtagsResource {
	constructor(private readonly client: MetrixClient) {}

	async search(filters: BagtagFilters = {}): Promise<BagtagListPage> {
		const body = await this.client.getText("bagtags_server.php", {
			name: filters.name,
			country_code: filters.countryCode,
		});
		const doc = this.client.parseFragment(body);

		return {
			bagtags: Array.from(doc.querySelectorAll("a.gridlist")).reduce<
				BagtagListPage["bagtags"]
			>((bagtags, card) => {
				const href = card.getAttribute("href");
				const id = href?.match(/bagtag_id=(\d+)/)?.[1];
				const section = card.querySelector("section");
				const name = text(section?.querySelector("h2"));
				if (!id || !name) return bagtags;

				let location: string | undefined;
				let club: string | undefined;
				let tagCount: number | undefined;

				for (const item of Array.from(
					section?.querySelectorAll(".metadata-list li") ?? [],
				)) {
					const itemText = text(item);
					const icon =
						item.querySelector("use")?.getAttribute("xlink:href") ??
						item.querySelector("use")?.getAttribute("href") ??
						"";

					if (icon.includes("icon_location")) {
						location = itemText;
					} else if (item.querySelector(".fi-torsos-all")) {
						club = itemText.replace(/^[^:]+:\s*/, "").trim() || undefined;
					} else if (item.querySelector(".fi-price-tag")) {
						tagCount = numberFrom(itemText);
					}
				}

				const locationParts = location
					?.split(",")
					.map((part) => part.trim())
					.filter(Boolean);

				bagtags.push({
					id,
					name,
					url: absoluteUrl(href, this.client.baseUrl) ?? href ?? "",
					logoUrl: absoluteUrl(
						section
							?.querySelector("img.visual-identifier")
							?.getAttribute("src"),
						this.client.baseUrl,
					),
					location,
					country: locationParts?.[0],
					club,
					tagCount,
				});
				return bagtags;
			}, []),
		};
	}

	async history(id: string, playerId: string): Promise<BagtagHistory> {
		const bagtagId = normalizeBagtagId(id);
		const doc = await this.client.getDocument("bagtag/", {
			u: "history",
			bagtag_id: bagtagId,
			bagtag_player_id: playerId,
		});

		const dateFormat = await this.client.ensureDateFormat();
		const numberHistory: BagtagHistory["numberHistory"] = [];
		const playerHistory: BagtagHistory["playerHistory"] = [];

		for (const list of Array.from(doc.querySelectorAll("ul.datalist"))) {
			const entries = Array.from(list.querySelectorAll("li"))
				.map((item) => {
					const value = text(item);
					const separator = value.indexOf(" - ");
					return {
						dateLabel:
							separator >= 0 ? value.slice(0, separator) : value,
						entry: separator >= 0 ? value.slice(separator + 3) : "",
					};
				})
				.filter((entry) => entry.entry.trim() !== "");
			if (entries.length === 0) continue;

			const isPlayerHistory = entries.every((entry) =>
				/^\d+$/.test(entry.entry.trim()),
			);
			for (const entry of entries) {
				if (isPlayerHistory) {
					playerHistory.push({
						date: parseDateTime(entry.dateLabel, dateFormat),
						number: numberFrom(entry.entry),
					});
				} else {
					numberHistory.push({
						date: parseDateTime(entry.dateLabel, dateFormat),
						playerName: entry.entry,
					});
				}
			}
		}

		return { numberHistory, playerHistory };
	}

	async get(id: string): Promise<BagtagDetail> {
		const bagtagId = normalizeBagtagId(id);
		const doc = await this.client.getDocument("bagtag/", {
			bagtag_id: bagtagId,
		});
		const owners = Array.from(doc.querySelectorAll("ol.namelist li a")).map(
			(anchor): BagtagOwner => {
				const label = text(anchor);
				const rank = numberFrom(label.match(/^(\d+)\./)?.[1]);
				return {
					rank,
					name: label.replace(/^\d+\.\s*/, "").trim(),
					playerId: anchor
						.getAttribute("href")
						?.match(/bagtag_player_id=(\d+)/)?.[1],
				};
			},
		);

		return {
			id: bagtagId,
			name: text(doc.querySelector("h1")),
			logoUrl: absoluteUrl(
				doc.querySelector("#img-bagtag")?.getAttribute("src"),
				this.client.baseUrl,
			),
			owners,
		};
	}
}

function normalizeBagtagId(id: string): string {
	const trimmed = id.trim();
	const match = trimmed.match(/bagtag_id=(\d+)/) ?? trimmed.match(/^(\d+)$/);
	if (match) return match[1];
	throw new MetrixError(`Invalid bagtag id: ${id}`);
}
