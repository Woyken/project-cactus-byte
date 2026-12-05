import type { MetrixClient } from "../client";
import { absoluteUrl, idFromHref, text } from "../dom";
import type {
	GlobalSearchGroup,
	GlobalSearchItem,
	GlobalSearchResult,
} from "../types";

export class SearchResource {
	constructor(private readonly client: MetrixClient) {}

	async global(query: string): Promise<GlobalSearchResult> {
		const doc = await this.client.getDocument("search.php", { value: query });
		const groups: GlobalSearchGroup[] = [];

		for (const heading of Array.from(doc.querySelectorAll("h2"))) {
			const status = heading.querySelector(".filterstatus");
			const title = text(heading).replace(text(status), "").trim();
			if (!title) continue;

			const container = heading.nextElementSibling;
			const cards = container?.querySelectorAll("a.gridlist") ?? [];
			if (cards.length === 0) continue;

			const items = Array.from(cards).reduce<GlobalSearchItem[]>(
				(entries, card) => {
					const href = card.getAttribute("href");
					const label = text(card.querySelector("section h2")) || text(card);
					if (!href || !label) return entries;

					entries.push({
						label,
						url: absoluteUrl(href, this.client.baseUrl) ?? href,
						id: searchItemId(href),
						meta: Array.from(
							card.querySelectorAll(".metadata-list li"),
						).map((item) => text(item)),
					});
					return entries;
				},
				[],
			);

			if (items.length > 0) groups.push({ title, items });
		}

		return { query, groups };
	}
}

function searchItemId(href: string): string | undefined {
	return (
		idFromHref(href, "player") ??
		idFromHref(href, "course") ??
		idFromHref(href, "club") ??
		idFromHref(href, "competition")
	);
}
