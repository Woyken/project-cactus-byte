import { MetrixError, type MetrixClient } from "../client";
import { readFormValues } from "../dom";
import type { AccountProfile, ProfileUpdate, WriteResult } from "../types";

export class ProfileResource {
	constructor(private readonly client: MetrixClient) {}

	async get(): Promise<AccountProfile> {
		const url = this.client.url("?u=account_edit");
		const doc = await this.client.getDocument("?u=account_edit");
		this.client.assertSignedIn(doc, url);

		const form = Array.from(doc.querySelectorAll("form")).find((entry) =>
			entry.querySelector('input[name="Action"][value="Save"]'),
		);
		if (!form) {
			throw new MetrixError("Profile edit form not found", url);
		}

		const values = readFormValues(form);
		const value = (name: string) => values.get(name) || undefined;
		return {
			name: value("name"),
			firstName: value("firstname"),
			lastName: value("lastname"),
			nickname: value("nickname"),
			email: value("email2"),
			gender: value("gender"),
			birthyear: value("birthyear"),
			countryCode: value("country_code"),
			area: value("area"),
			city: value("city"),
			languageCode: value("language_code"),
			unit: value("unit"),
			dateFormat: value("date_format"),
			pdga: value("pdga"),
			defaultClubId: value("DefaultClub"),
		};
	}

	async update(fields: ProfileUpdate): Promise<WriteResult> {
		const url = this.client.url("?u=account_edit");
		const doc = await this.client.getDocument("?u=account_edit");
		this.client.assertSignedIn(doc, url);

		const form = Array.from(doc.querySelectorAll("form")).find((entry) =>
			entry.querySelector('input[name="Action"][value="Save"]'),
		);
		if (!form) {
			throw new MetrixError("Profile edit form not found", url);
		}

		const body = readFormValues(form);
		body.set("Action", "Save");

		const mapped: Record<string, string | undefined> = {
			firstname: fields.firstname,
			lastname: fields.lastname,
			name: fields.name,
			nickname: fields.nickname,
			gender: fields.gender,
			birthyear: fields.birthyear,
			country_code: fields.countryCode,
			area: fields.area,
			city: fields.city,
			language_code: fields.languageCode,
			unit: fields.unit,
			date_format: fields.dateFormat,
			pdga: fields.pdga,
			DefaultClub: fields.defaultClubId,
		};
		for (const [key, value] of Object.entries(mapped)) {
			if (value !== undefined) body.set(key, value);
		}

		const response = await this.client.postForm("?u=account_edit", body);
		return { url: response.url, text: await response.text() };
	}

	async uploadFace(file: Blob): Promise<string> {
		return this.uploadProfileImage("save-profile-face", file);
	}

	async uploadCover(file: Blob): Promise<string> {
		return this.uploadProfileImage("save-profile-cover", file);
	}

	private async uploadProfileImage(
		content: "save-profile-face" | "save-profile-cover",
		file: Blob,
	): Promise<string> {
		const form = new FormData();
		form.append("profilePic", file);
		const response = await this.client.postMultipart("api_internal.php", form, {
			content,
		});
		return response.text();
	}
}
