import type { MetrixClient } from "../client";
import {
	absoluteUrl,
	tableBodyRows,
	tableCells,
	text,
} from "../dom";
import type { Association } from "../types";

export class AssociationsResource {
	constructor(private readonly client: MetrixClient) {}

	async list(): Promise<Association[]> {
		const doc = await this.client.getDocument("?u=associations");
		const table =
			doc.querySelector("table.table-list") ?? doc.querySelector("table");
		if (!table) return [];

		return tableBodyRows(table).reduce<Association[]>((items, row) => {
			const cells = tableCells(row);
			const name = text(cells[0]);
			if (!name) return items;

			const onclick = row.getAttribute("onclick") ?? "";
			const id = onclick.match(/association_id=(\d+)/)?.[1];
			const href = cells[0]?.querySelector("a")?.getAttribute("href");
			items.push({
				id,
				name,
				url: absoluteUrl(href, this.client.baseUrl),
			});
			return items;
		}, []);
	}
}
