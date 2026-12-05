import type { MetrixClient } from "../client";

export class DashboardResource {
	constructor(private readonly client: MetrixClient) {}

	/**
	 * Fetch a dashboard fragment from main_server.php. Sections are
	 * server-defined (for example "weeklies_real" or "metrix_rating_json").
	 */
	async section(section: string): Promise<string> {
		const params = { section };
		const url = this.client.url("main_server.php", params);
		const text = await this.client.getText("main_server.php", params);
		this.client.assertNotLoginPage(text, url);
		return text;
	}

	async likeAnnouncement(
		announcementId: string,
		action: "like" | "unlike" = "like",
	): Promise<string> {
		const params = { aid: announcementId, action };
		const url = this.client.url("announcement_like.php", params);
		const text = await this.client.getText("announcement_like.php", params);
		this.client.assertNotLoginPage(text, url);
		return text;
	}

	async dismissAnnouncement(announcementId: string): Promise<string> {
		const params = { aid: announcementId };
		const url = this.client.url("announcement_dismiss.php", params);
		const text = await this.client.getText("announcement_dismiss.php", params);
		this.client.assertNotLoginPage(text, url);
		return text;
	}
}
