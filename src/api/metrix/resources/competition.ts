import {
	MetrixError,
	MetrixParseError,
	type MetrixClient,
	type QueryParams,
} from "../client";
import {
	absoluteUrl,
	attr,
	backgroundImageUrl,
	idFromHref,
	numberFrom,
	parseDateTime,
	parseDateTimeFromText,
	parseOptionList,
	readFormValues,
	readHeaderGroups,
	tableBodyRows,
	tableCells,
	tableColumns,
	text,
	textExcluding,
} from "../dom";
import type {
	CompetitionAction,
	CompetitionAdminGroup,
	CompetitionAdminPlayer,
	CompetitionAdminPlayers,
	CompetitionAdminRegistration,
	CompetitionAdminResult,
	CompetitionBreadcrumb,
	CompetitionComment,
	CompetitionCreateOptions,
	CompetitionCreateResult,
	CompetitionDetail,
	CompetitionDivisionResult,
	CompetitionInfo,
	CompetitionLogEntry,
	CompetitionLogFilters,
	CompetitionParent,
	CompetitionPlayerResult,
	CompetitionRegistration,
	CompetitionRegistrationDivision,
	CompetitionRegistrationList,
	CompetitionRegistrationOption,
	CompetitionRegistrationOptions,
	CompetitionRegisterOptions,
	CompetitionResults,
	CompetitionScorecardOptions,
	CompetitionSeriesItem,
	CompetitionShareImage,
	CompetitionStatRow,
	CompetitionStats,
	CompetitionTab,
	CompetitionUpdate,
	HeadToHeadRow,
	ThrowsViewer,
	WriteResult,
} from "../types";
import { parseThrowsViewer } from "./throws";

export class CompetitionResource {
	constructor(private readonly client: MetrixClient) {}

	async get(id: string): Promise<CompetitionDetail> {
		const competitionId = normalizeCompetitionId(id);
		const doc = await this.client.getDocument(`/${competitionId}`);
		const dateFormat = await this.client.ensureDateFormat();
		return parseCompetitionDetail(
			doc,
			competitionId,
			this.client.baseUrl,
			dateFormat,
		);
	}

	async results(id: string): Promise<CompetitionResults> {
		const competitionId = normalizeCompetitionId(id);
		const doc = await this.client.getDocument(`/${competitionId}`, {
			view: "result",
		});
		return parseCompetitionResults(doc);
	}

	async info(id: string): Promise<CompetitionInfo> {
		const competitionId = normalizeCompetitionId(id);
		const doc = await this.client.getDocument(`/${competitionId}`, {
			view: "info",
		});
		const overview = doc.querySelector(".overview");
		if (!overview) return { html: "", text: "", images: [] };
		if (!overview.querySelector('ul.tabs a[href*="view=info"]')) {
			return { html: "", text: "", images: [] };
		}

		const clone = overview.cloneNode(true) as Element;
		for (const element of Array.from(
			clone.querySelectorAll("ul.tabs, style, script"),
		)) {
			element.remove();
		}
		for (const image of Array.from(clone.querySelectorAll("img[src]"))) {
			const src = absoluteUrl(
				image.getAttribute("src"),
				this.client.baseUrl,
			);
			if (src) image.setAttribute("src", src);
		}
		for (const anchor of Array.from(clone.querySelectorAll("a[href]"))) {
			const href = absoluteUrl(
				anchor.getAttribute("href"),
				this.client.baseUrl,
			);
			if (href) anchor.setAttribute("href", href);
		}

		return {
			html: clone.innerHTML,
			text: text(clone),
			images: Array.from(clone.querySelectorAll("img[src]")).reduce<string[]>(
				(images, image) => {
					const src = image.getAttribute("src");
					if (src) images.push(src);
					return images;
				},
				[],
			),
		};
	}

	async adminPlayers(id: string): Promise<CompetitionAdminPlayers> {
		const competitionId = normalizeCompetitionId(id);
		const url = this.client.url("?u=competition_edit_players", {
			ID: competitionId,
		});
		const views = await Promise.all(
			[1, 2, 4, 5].map((view) =>
				this.client.getDocument("?u=competition_edit_players", {
					ID: competitionId,
					view,
				}),
			),
		);
		const [general, registration, groups, results] = views;
		if (
			!views.some((doc) =>
				doc.querySelector(
					"#id_players, #id_players_register, #id_players_group, #id_players_result",
				),
			)
		) {
			throw new MetrixError(
				"Competition admin player data requires TD access",
				url,
			);
		}

		return {
			general: readAdminRows(general, "#id_players", url).map(
				parseAdminPlayer,
			),
			registration: readAdminRows(
				registration,
				"#id_players_register",
				url,
			).map(parseAdminRegistration),
			groups: readAdminRows(groups, "#id_players_group", url).map(
				parseAdminGroup,
			),
			results: readAdminRows(results, "#id_players_result", url).map(
				parseAdminResult,
			),
			columns: readAdminColumns(registration),
		};
	}

	async updateInfo(
		id: string,
		options: { infoComment: string; language?: string },
	): Promise<WriteResult> {
		const competitionId = normalizeCompetitionId(id);
		const language = options.language ?? "en";
		const response = await this.client.postForm(
			"?u=competition_edit_info",
			{
				lang: language,
				InfoComment: options.infoComment,
				Save: "Save",
			},
			{ ID: competitionId, lang: language },
		);
		return { url: response.url, text: await response.text() };
	}

	async updateDescription(
		id: string,
		options: { description: string; language?: string },
	): Promise<WriteResult> {
		const competitionId = normalizeCompetitionId(id);
		const language = options.language ?? "en";
		const response = await this.client.postForm(
			"?u=competition_description",
			{
				lang: language,
				description: options.description,
				Action: "Save",
			},
			{ lang: language, ID: competitionId },
		);
		return { url: response.url, text: await response.text() };
	}

	async registration(id: string): Promise<CompetitionRegistration> {
		const competitionId = normalizeCompetitionId(id);
		const doc = await this.client.getDocument(`/${competitionId}`, {
			view: "registration",
		});
		const dateFormat = await this.client.ensureDateFormat();
		return parseCompetitionRegistration(doc, dateFormat);
	}

	async registrationList(
		id: string,
	): Promise<CompetitionRegistrationList> {
		const competitionId = normalizeCompetitionId(id);
		const url = this.client.url("?u=registration_list", {
			ID: competitionId,
		});
		const doc = await this.client.getDocument("?u=registration_list", {
			ID: competitionId,
		});
		const table = doc.querySelector("table.data.data-hover");
		if (!table) {
			throw new MetrixError(
				"Competition registration list requires TD access",
				url,
			);
		}

		return {
			columns: tableColumns(table),
			rows: tableBodyRows(table).map((row) =>
				tableCells(row).map((cell) => text(cell)),
			),
		};
	}

	async registrationOptions(
		id: string,
		options: {
			gameMode?: string;
			player1Id?: string;
			player2Id?: string;
			pdga1?: string;
			pdga2?: string;
			classId?: string;
			userIdTd?: string;
		} = {},
	): Promise<CompetitionRegistrationOptions> {
		const competitionId = normalizeCompetitionId(id);
		const raw = await this.client.getJson<Record<string, unknown>>(
			"register_get_classes_server.php",
			{
				ID: competitionId,
				game_mode: options.gameMode ?? "d",
				player1_id: options.player1Id ?? "",
				player2_id: options.player2Id ?? "",
				pdga1: options.pdga1 ?? "",
				pdga2: options.pdga2 ?? "",
				class_id: options.classId ?? "",
				userid_td: options.userIdTd ?? "",
			},
		);
		const classes: CompetitionRegistrationOption[] = parseOptionList(
			this.client.parseFragment(String(raw.Classes ?? "")),
		)
			.filter((option) => option.value !== "")
			.map((option) => ({ id: option.value, label: option.label }));

		return {
			allowRegistration:
				raw.AllowRegistration === 1 || raw.AllowRegistration === "1",
			classId:
				raw.ClassID === undefined || raw.ClassID === 0
					? undefined
					: String(raw.ClassID),
			classes,
			error: raw.Error ? String(raw.Error) : undefined,
		};
	}

	async register(
		id: string,
		options: CompetitionRegisterOptions = {},
	): Promise<WriteResult> {
		const competitionId = normalizeCompetitionId(id);
		const pageUrl = this.client.url("?u=register_add", { ID: competitionId });
		const doc = await this.client.getDocument("?u=register_add", {
			ID: competitionId,
		});
		this.client.assertSignedIn(doc, pageUrl);

		const form = Array.from(doc.querySelectorAll("form")).find((entry) =>
			entry.querySelector('[name="Action_register"]'),
		);
		if (!form) {
			throw new MetrixError("Registration form not found", pageUrl);
		}

		const registration = await this.registrationOptions(competitionId);
		if (!registration.allowRegistration) {
			throw new MetrixError(
				registration.error || "Registration is not open",
				pageUrl,
			);
		}
		const classId =
			options.classId ?? registration.classId ?? registration.classes[0]?.id;
		if (!classId) {
			throw new MetrixError("No registration division available", pageUrl);
		}

		const body = readFormValues(form);
		body.set("ClassID", classId);
		body.set("Action_register", "Register");
		if (options.follow === true) body.set("Follow", "on");
		else if (options.follow === false) body.delete("Follow");

		const action = form.getAttribute("action") || pageUrl;
		const actionUrl = new URL(action, this.client.baseUrl);
		const response = await this.client.postForm(
			`${actionUrl.pathname}${actionUrl.search}`,
			body,
		);
		return { url: response.url, text: await response.text() };
	}

	async changeRegistration(
		id: string,
		options: { classId?: string } = {},
	): Promise<WriteResult> {
		const competitionId = normalizeCompetitionId(id);
		const pageUrl = this.client.url("?u=register_edit", {
			ID: competitionId,
		});
		const doc = await this.client.getDocument("?u=register_edit", {
			ID: competitionId,
		});
		this.client.assertSignedIn(doc, pageUrl);

		const form = Array.from(doc.querySelectorAll("form")).find((entry) =>
			entry.querySelector('[name="Action_register_edit"]'),
		);
		if (!form) {
			throw new MetrixError("Registration edit form not found", pageUrl);
		}

		const body = readFormValues(form);
		if (options.classId) body.set("ClassID", options.classId);
		body.set("Action_register_edit", "Change");

		const action = form.getAttribute("action") || pageUrl;
		const actionUrl = new URL(action, this.client.baseUrl);
		const response = await this.client.postForm(
			`${actionUrl.pathname}${actionUrl.search}`,
			body,
		);
		return { url: response.url, text: await response.text() };
	}

	async unregister(id: string): Promise<WriteResult> {
		const competitionId = normalizeCompetitionId(id);
		const params = { remove2: 1, ID: competitionId };
		const response = await this.client.get("?u=register_add", params);
		const text = await response.text();
		this.client.assertNotLoginPage(text, response.url);
		return { url: response.url, text };
	}

	async stats(id: string, view: string): Promise<CompetitionStats> {
		const competitionId = normalizeCompetitionId(id);
		const doc = await this.client.getDocument(`/${competitionId}`, { view });
		return parseCompetitionStats(doc, view);
	}

	async headToHead(
		id: string,
		scorecardIds: string[],
		options: { previousRounds?: string | number } = {},
	): Promise<HeadToHeadRow[]> {
		const competitionId = normalizeCompetitionId(id);
		const raw = await this.client.getJson<unknown>(
			"head_to_head_server.php",
			{
				ID: competitionId,
				PlayerID1: scorecardIds[0] ?? "",
				PlayerID2: scorecardIds[1] ?? "",
				PlayerID3: scorecardIds[2] ?? "",
				PlayerID4: scorecardIds[3] ?? "",
				PreviousRounds: options.previousRounds ?? "",
			},
		);
		return Array.isArray(raw)
			? raw.map((row) =>
					Array.isArray(row)
						? row.map((value) =>
								typeof value === "number" ? value : String(value),
							)
						: [],
				)
			: [];
	}

	async throws(id: string): Promise<ThrowsViewer> {
		const competitionId = normalizeCompetitionId(id);
		const raw = await this.client.getJson<unknown>("throws_viewer_server.php", {
			competitionId,
		});
		return parseThrowsViewer(raw);
	}

	async scorecards(id: string): Promise<ThrowsViewer> {
		const competitionId = normalizeCompetitionId(id);
		const raw = await this.client.getJson<unknown>("throws_viewer_server.php", {
			onlyScorecards: 1,
			competitionId,
		});
		return parseThrowsViewer(raw);
	}

	async scorecard(
		id: string,
		options: CompetitionScorecardOptions = {},
	): Promise<CompetitionResults> {
		const competitionId = normalizeCompetitionId(id);
		const body = await this.client.getText("scorecard_server2.php", {
			ID: competitionId,
			view: options.view ?? "result",
			DateTime: options.dateTime ?? 0,
			player: options.player ?? 0,
			class: options.classId ?? 0,
			pool: options.pool ?? "",
		});
		return parseCompetitionResults(this.client.parseFragment(body));
	}

	async scorecardPdf(
		id: string,
		player?: string | number,
	): Promise<Blob> {
		return this.download(
			"scorecard_pdf",
			normalizeCompetitionId(id),
			{ player },
			"application/pdf",
		);
	}

	async scorecardExcel(id: string): Promise<Blob> {
		return this.download(
			"scorecard_excel",
			normalizeCompetitionId(id),
			{},
			"application/vnd.ms-excel",
		);
	}

	async groupsPdf(id: string): Promise<Blob> {
		return this.download(
			"groups_pdf",
			normalizeCompetitionId(id),
			{},
			"application/pdf",
		);
	}

	async groupsPrintPdf(id: string): Promise<Blob> {
		return this.download(
			"groups_print_pdf",
			normalizeCompetitionId(id),
			{},
			"application/pdf",
		);
	}

	private async download(
		route: string,
		competitionId: string,
		extra: QueryParams,
		contentType: string,
	): Promise<Blob> {
		const params: QueryParams = { u: route, ID: competitionId, ...extra };
		const blob = await this.client.getBlob("/", params);
		if (!blob.type.startsWith(contentType)) {
			throw new MetrixError(
				`Export "${route}" is not available for this competition`,
				this.client.url("/", params),
			);
		}
		return blob;
	}

	async playerMetrix(scorecardId: string): Promise<Record<string, unknown>> {
		return this.client.getJson<Record<string, unknown>>("api.php", {
			content: "competition_player_metrix",
			scorecard_id: scorecardId,
		});
	}

	async shareImage(id: string): Promise<CompetitionShareImage> {
		const competitionId = normalizeCompetitionId(id);
		const raw = await this.client.getJson<{ URL?: string }>(
			"draw_scorecard.php",
			{ publish: competitionId },
		);
		if (!raw.URL) {
			throw new MetrixError(
				"No share image URL returned",
				this.client.url("draw_scorecard.php", { publish: competitionId }),
			);
		}
		return { url: raw.URL };
	}

	async shareScorecardImage(
		id: string,
		options: { query?: Record<string, string> } = {},
	): Promise<CompetitionShareImage> {
		const competitionId = normalizeCompetitionId(id);
		const params = {
			r: Date.now(),
			id: competitionId,
			...options.query,
		};
		const raw = await this.client.getJson<{ URL?: string }>(
			"draw_scorecard.php",
			params,
		);
		if (!raw.URL) {
			throw new MetrixError(
				"No share scorecard image URL returned",
				this.client.url("draw_scorecard.php", params),
			);
		}
		return { url: raw.URL };
	}

	async follow(id: string, follow = true): Promise<string> {
		const competitionId = normalizeCompetitionId(id);
		const params = {
			...(follow
				? { follow: competitionId }
				: { unfollow: competitionId }),
			r: Date.now(),
		};
		const url = this.client.url("competition_follow.php", params);
		const text = await this.client.getText("competition_follow.php", params);
		this.client.assertNotLoginPage(text, url);
		return text;
	}

	async comments(id: string): Promise<CompetitionComment[]> {
		const competitionId = normalizeCompetitionId(id);
		const doc = await this.client.getDocument(`/${competitionId}`, {
			view: "comments",
		});
		return Array.from(doc.querySelectorAll(".comment")).reduce<
			CompetitionComment[]
		>((comments, comment) => {
			const title = comment.querySelector(".comment-title");
			const author = text(title?.querySelector("strong"));
			if (!author) return comments;

			const anchorId =
				comment.previousElementSibling?.getAttribute("id") ?? "";

			comments.push({
				id: anchorId.startsWith("comment-")
					? anchorId.slice("comment-".length)
					: undefined,
				author,
				avatarUrl: absoluteUrl(
					comment
						.querySelector(".profile-face-small img")
						?.getAttribute("src"),
					this.client.baseUrl,
				),
				date: parseDateTime(
					text(title?.querySelector(".text-dark-gray")),
					"d.m.Y",
				),
				text: textExcluding(
					comment.querySelector(".comment-box"),
					".comment-title, .comment, .comment-box",
				),
			});
			return comments;
		}, []);
	}

	async editLog(
		id: string,
		filters: CompetitionLogFilters = {},
	): Promise<CompetitionLogEntry[]> {
		const competitionId = normalizeCompetitionId(id);
		const body = await this.client.getText(
			"competition_edit_log_action_server.php",
			{
				ID: competitionId,
				sort_name: filters.sortName ?? "created_on",
				sort_order: filters.sortOrder ?? "desc",
				type: filters.type,
				content: filters.content,
			},
		);
		const table = this.client.parseFragment(body).querySelector("table");
		if (!table) return [];
		const dateFormat = await this.client.ensureDateFormat();

		return Array.from(table.querySelectorAll("tr")).reduce<
			CompetitionLogEntry[]
		>((entries, row) => {
			const cells = tableCells(row);
			if (cells.length < 4) return entries;
			if (cells.some((cell) => cell.tagName === "TH")) return entries;
			const action = text(cells[0]);
			if (!action) return entries;
			entries.push({
				action,
				content: text(cells[1]),
				createdAt: parseDateTime(text(cells[2]), dateFormat),
				createdBy: text(cells[3]),
			});
			return entries;
		}, []);
	}

	async addComment(id: string, comment: string): Promise<string> {
		if (!comment.trim()) {
			throw new MetrixError("Comment must not be empty");
		}
		const competitionId = normalizeCompetitionId(id);
		const pageUrl = this.client.url(`/${competitionId}`);
		const doc = await this.client.getDocument(`/${competitionId}`);
		this.client.assertSignedIn(doc, pageUrl);
		const parentId =
			attr(doc.querySelector("#idFirstParentCompetitionID"), "value") ??
			competitionId;
		const params = { post: comment, ID: parentId };
		const url = this.client.url(
			"scorecard_server_savecomment.php",
			params,
		);
		const text = await this.client.getText(
			"scorecard_server_savecomment.php",
			params,
		);
		this.client.assertNotLoginPage(text, url);
		return text;
	}

	async update(
		id: string,
		fields: CompetitionUpdate,
	): Promise<WriteResult> {
		const competitionId = normalizeCompetitionId(id);
		const url = this.client.url("?u=competition_edit", { ID: competitionId });
		const doc = await this.client.getDocument("?u=competition_edit", {
			ID: competitionId,
		});
		this.client.assertSignedIn(doc, url);

		const form = Array.from(doc.querySelectorAll("form")).find(
			(entry) =>
				entry.querySelector('input[name="Action"][value="Save"]') &&
				entry.querySelector('input[name="name"]'),
		);
		if (!form) {
			throw new MetrixError("Competition edit form not found", url);
		}

		const body = readFormValues(form);
		const mapped: Record<string, string | undefined> = {
			name: fields.name,
			comment: fields.comment,
			date: fields.date,
			time: fields.time,
			date_start: fields.startDate,
			date_end: fields.endDate,
			accesslevel: fields.accessLevel,
			game_mode: fields.gameMode,
			usegroups:
				fields.useGroups === undefined
					? undefined
					: fields.useGroups
						? "1"
						: "0",
			metrix: fields.metrix,
			is_competition_closed:
				fields.closed === undefined ? undefined : fields.closed ? "1" : "0",
			country_code: fields.countryCode,
			rating:
				fields.rating === undefined ? undefined : fields.rating ? "1" : "0",
		};
		for (const [key, value] of Object.entries(mapped)) {
			if (value !== undefined) body.set(key, value);
		}
		body.set("Action", "Save");

		const response = await this.client.postForm(
			"?u=competition_edit",
			body,
			{ ID: competitionId },
		);
		return { url: response.url, text: await response.text() };
	}

	async createTraining(
		options: CompetitionCreateOptions,
	): Promise<CompetitionCreateResult> {
		return this.create(1, options);
	}

	async createCompetition(
		options: CompetitionCreateOptions,
	): Promise<CompetitionCreateResult> {
		return this.create(2, options);
	}

	private async create(
		competitionType: 1 | 2,
		options: CompetitionCreateOptions,
	): Promise<CompetitionCreateResult> {
		const date = options.date ?? formatDateInput(new Date());
		const time = options.time ?? formatTimeInput(new Date());
		const body: Record<string, string> = {
			multiday_value: "0",
			date,
			time,
			start_date: options.startDate ?? date,
			end_date: options.endDate ?? date,
			name:
				options.name ??
				(competitionType === 1 ? "API training" : "API competition"),
			comment: options.comment ?? "",
			game_mode: options.gameMode ?? "r",
			accesslevel: options.accessLevel ?? "0",
			payment_yes: options.payment ? "1" : "0",
		};
		body[options.continueEditing ? "SaveEdit" : "SaveStart"] =
			options.continueEditing
				? "Create and continue editing"
				: "Create and start";

		const response = await this.client.postForm("?u=competition_add", body, {
			competitiontype: competitionType,
			courseid: options.courseId,
			custom_course: "",
			parentid: "",
			record_type: 2,
		});
		const text = await response.text();
		const id =
			response.url.match(/\/(\d+)(?:$|[/?&#])/)?.[1] ??
			response.url.match(/[?&]ID=(\d+)/)?.[1] ??
			text.match(/idCompetitionID[^>]*value="(\d+)"/)?.[1];
		if (!id) {
			throw new MetrixParseError(
				"competition_create",
				"No competition id in response",
				response.url,
			);
		}

		return { id, url: response.url, text };
	}
}

function formatDateInput(date: Date): string {
	const year = date.getFullYear();
	const month = `${date.getMonth() + 1}`.padStart(2, "0");
	const day = `${date.getDate()}`.padStart(2, "0");
	return `${year}-${month}-${day}`;
}

function formatTimeInput(date: Date): string {
	const hours = `${date.getHours()}`.padStart(2, "0");
	const minutes = `${date.getMinutes()}`.padStart(2, "0");
	return `${hours}:${minutes}`;
}

function normalizeCompetitionId(id: string): string {
	const trimmed = id.trim();
	if (/^\d+$/.test(trimmed)) return trimmed;
	const match = trimmed.match(/(?:^|\/)(\d+)(?:$|[/?&#])/);
	if (match) return match[1];
	throw new MetrixError(`Invalid competition id: ${id}`);
}

function parseCompetitionDetail(
	doc: Document,
	id: string,
	baseUrl: string,
	dateFormat: Parameters<typeof parseDateTime>[1],
): CompetitionDetail {
	const header = doc.querySelector(".main-header");
	const title = header?.querySelector(".main-title h1");
	const anchors = Array.from(title?.querySelectorAll("a") ?? []);
	const name = text(anchors.at(-1)) || text(title);
	const parentAnchor = anchors.length > 1 ? anchors.at(-2) : undefined;

	const parent: CompetitionParent | undefined = parentAnchor
		? {
				id: idFromHref(parentAnchor.getAttribute("href"), "competition"),
				name: text(parentAnchor),
			}
		: undefined;

	const info = header?.querySelector("p");
	const segments = text(info)
		.split("|")
		.map((segment) => segment.trim())
		.filter(Boolean);
	const startLabel = segments[0];
	const courseAnchor = info?.querySelector("a");
	const coverImageUrl =
		absoluteUrl(
			backgroundImageUrl(doc.querySelector(".cover-image-wrapper")),
			baseUrl,
		) ??
		absoluteUrl(
			doc
				.querySelector('meta[property="og:image"]')
				?.getAttribute("content"),
			baseUrl,
		);

	return {
		id,
		name,
		parent: parent?.name ? parent : undefined,
		series: parseSeries(doc, dateFormat),
		startLabel,
		startAt: parseDateTime(startLabel, dateFormat),
		course: courseAnchor
			? {
					id: idFromHref(courseAnchor.getAttribute("href"), "course"),
					name: text(courseAnchor),
				}
			: undefined,
		location: segments.length > 1 ? segments.at(-1) : undefined,
		coverImageUrl,
		breadcrumbs: parseBreadcrumbs(doc),
		tabs: parseTabs(doc, baseUrl),
		actions: parseActions(doc, baseUrl),
		comment: parseComment(doc),
		signedIn: doc
			.querySelector('meta[name="user-logged-in"]')
			?.getAttribute("content") === "true",
	};
}

function parseSeries(
	doc: Document,
	dateFormat: Parameters<typeof parseDateTime>[1],
): CompetitionSeriesItem[] {
	const nav = doc.querySelector("#competition-submenu nav");
	if (!nav) return [];

	return Array.from(nav.querySelectorAll("a")).map((anchor) => {
		const name = text(anchor.querySelector("b")) || text(anchor);
		const dateLabel = text(anchor).replace(name, "").trim() || undefined;
		let depth = 0;
		let current: Element | null = anchor.parentElement;
		while (current && current !== nav) {
			if (current.tagName === "UL") depth += 1;
			current = current.parentElement;
		}

		return {
			id: idFromHref(anchor.getAttribute("href"), "competition") ?? "",
			name,
			dateLabel,
			startAt: parseDateTime(dateLabel, dateFormat),
			active: anchor.classList.contains("active"),
			depth,
		};
	}).filter((item) => item.id && item.name);
}

function parseBreadcrumbs(doc: Document): CompetitionBreadcrumb[] {
	return Array.from(doc.querySelectorAll(".breadcrumbs li")).reduce<
		CompetitionBreadcrumb[]
	>((acc, item) => {
		const anchor = item.querySelector("a");
		const label =
			text(anchor) ||
			text(item.querySelector("strong")) ||
			text(item);
		if (!label) return acc;
		acc.push({
			label,
			competitionId: idFromHref(
				anchor?.getAttribute("href"),
				"competition",
			),
		});
		return acc;
	}, []);
}

function parseTabs(doc: Document, baseUrl: string): CompetitionTab[] {
	const items = Array.from(
		doc.querySelectorAll(".overview ul.tabs.secondary li, .overview ul.tabs li"),
	);
	const seen = new Set<string>();
	const tabs: CompetitionTab[] = [];
	const hasActiveClass = items.some((item) =>
		item.classList.contains("is-active"),
	);
	// Anonymous pages repeat aria-selected on several tabs, so only trust it
	// when exactly one tab carries it.
	const ariaSelectedCount = items.filter((item) =>
		item.querySelector('a[aria-selected="true"]'),
	).length;

	for (const item of items) {
		const anchor = item.querySelector("a");
		if (!anchor) continue;
		const label = text(anchor);
		if (!label) continue;
		const href = anchor.getAttribute("href");
		const view = href ? viewFromHref(href, baseUrl) : undefined;
		const key = `${label}:${view ?? ""}`.toLowerCase();
		if (seen.has(key)) continue;
		seen.add(key);
		tabs.push({
			label,
			view,
			active: hasActiveClass
				? item.classList.contains("is-active")
				: ariaSelectedCount === 1 &&
					anchor.getAttribute("aria-selected") === "true",
		});
	}

	return tabs;
}

function viewFromHref(href: string, baseUrl: string): string | undefined {
	try {
		const view = new URL(href, baseUrl).searchParams.get("view");
		if (view) return view;
	} catch {
		// Fall back to manual parsing.
	}
	return href.match(/view=([^&#]+)/i)?.[1];
}

function parseActions(doc: Document, baseUrl: string): CompetitionAction[] {
	const actions: CompetitionAction[] = [];
	const seen = new Set<string>();

	for (const anchor of Array.from(
		doc.querySelectorAll(".button-container a.button"),
	)) {
		const href = anchor.getAttribute("href") ?? undefined;
		const onclick = anchor.getAttribute("onclick") ?? "";
		const label = text(anchor);

		if (href?.includes("register")) {
			const key = `register:${label}`;
			if (!seen.has(key)) {
				seen.add(key);
				actions.push({
					type: "register",
					label,
					href: absoluteUrl(href, baseUrl),
				});
			}
			continue;
		}

		if (onclick.includes("toggleCompetitionFollowing")) {
			const key = `follow:${label}`;
			if (!seen.has(key)) {
				seen.add(key);
				actions.push({ type: "follow", label });
			}
			continue;
		}

		if (anchor.getAttribute("data-open") === "sharer-modal") {
			const key = "share:";
			if (!seen.has(key)) {
				seen.add(key);
				actions.push({ type: "share", label: label || "Share" });
			}
		}
	}

	return actions;
}

function parseComment(doc: Document): string | undefined {
	const item = Array.from(doc.querySelectorAll(".main-header-meta li")).find(
		(entry) => entry.querySelector(".fi-comment"),
	);
	if (!item) return undefined;
	return textExcluding(item, ".text-dark-gray").trim() || undefined;
}

function parseCompetitionResults(doc: Document): CompetitionResults {
	const tables = Array.from(doc.querySelectorAll("table.score-table"));
	if (tables.length === 0) {
		return { par: [], divisions: [] };
	}

	let par: string[] = [];
	let totalPar: string | undefined;
	let parsedPar = false;
	const divisions: CompetitionDivisionResult[] = [];

	for (const table of tables) {
		const parRow = findParRow(table);
		if (!parsedPar && parRow) {
			const parCells = tableCells(parRow);
			const parSpan = Number(parCells[1]?.getAttribute("colspan") ?? 1);
			const parStart = parSpan >= 3 ? 2 : 4;
			par = parCells.slice(parStart, parCells.length - 2).map(text);
			totalPar = text(parCells.at(-1)) || undefined;
			parsedPar = true;
		}

		const firstHeaderLabel = text(
			table.querySelector("thead")?.querySelectorAll("th")[1],
		);
		const firstHeadIsDivision = /\(\d+\)/.test(firstHeaderLabel);
		const { groups } = readHeaderGroups(table, !firstHeadIsDivision);
		const effectiveGroups =
			groups.length > 0
				? groups
				: (() => {
						const rows = tableBodyRows(table).filter((row) => row !== parRow);
						return rows.length > 0
							? [{ label: "", playerCount: rows.length, rows }]
							: [];
					})();

		for (const group of effectiveGroups) {
			divisions.push({
				name: group.label || "All",
				playerCount: group.playerCount,
				players: parseResultRows(group.rows),
			});
		}
	}

	return { par, totalPar, divisions };
}

function findParRow(table: Element): Element | undefined {
	return Array.from(table.querySelectorAll("tr")).find((row) => {
		const cells = tableCells(row);
		return (
			cells.length > 2 &&
			(cells[1]?.getAttribute("colspan") === "3" ||
				/^par$/i.test(text(cells[1])))
		);
	});
}

function parseResultRows(rows: Element[]): CompetitionPlayerResult[] {
	return rows.reduce<CompetitionPlayerResult[]>((players, row) => {
		const cells = tableCells(row);
		if (cells.length < 2) return players;

		const nameCell = cells[1];
		const name = textExcluding(nameCell, "a.profile-link, svg") || text(nameCell);
		if (!name) return players;

		players.push({
			position: text(cells[0]),
			name,
			playerId: idFromHref(
				nameCell.querySelector("a[href*='/player/']")?.getAttribute("href"),
				"player",
			),
			initialToPar: text(cells[2]),
			playedHoles: text(cells[3]),
			scores: cells.slice(4, cells.length - 2).map(text),
			totalToPar: text(cells[cells.length - 2]),
			total: text(cells[cells.length - 1]),
			rowId: attr(row, "id"),
		});
		return players;
	}, []);
}

function parseCompetitionRegistration(
	doc: Document,
	dateFormat: Parameters<typeof parseDateTime>[1],
): CompetitionRegistration {
	const scope = doc.querySelector(".overview") ?? doc;
	const tables = Array.from(scope.querySelectorAll("table.data"));
	const conditionsTable = tables[0];
	const registrationTable = tables[1];

	const meta =
		conditionsTable?.previousElementSibling?.tagName === "UL"
			? (conditionsTable.previousElementSibling as Element)
			: scope.querySelector("ul.main-header-meta");
	const metaItems = Array.from(meta?.querySelectorAll("li") ?? []);
	const metaDates = metaItems
		.map((item) => {
			const label = text(item);
			return {
				label,
				value: parseDateTimeFromText(label, dateFormat),
			};
		})
		.filter(
			(item): item is { label: string; value: string } =>
				Boolean(item.value),
		);

	const lang = parsePageLang(doc);
	const registeredLabel = lang?.registered_players_count;
	const registeredItem =
		(registeredLabel
			? metaItems.find((item) => text(item).startsWith(registeredLabel))
			: undefined) ??
		metaItems.filter((item) => item.querySelector(".fi-torsos")).at(-1);
	const registeredPlayers = numberFrom(text(registeredItem));

	const conditions = {
		registrationStart: metaDates[0]?.value,
		registrationEnd: metaDates[1]?.value,
		registrationStartLabel: metaDates[0]?.label,
		registrationEndLabel: metaDates[1]?.label,
		registeredPlayers,
		divisions: conditionsTable
			? Array.from(conditionsTable.querySelectorAll("tr")).reduce<
					CompetitionRegistration["conditions"]["divisions"]
				>((items, row) => {
					if (row.querySelector("th")) return items;
					const cells = tableCells(row);
					if (cells.length < 2) return items;
					const code = text(cells[0].querySelector(".league"));
					const name =
						text(cells[0]).replace(code, "").trim() || text(cells[0]);
					if (!name) return items;
					items.push({
						code: code || undefined,
						name,
						conditions: text(cells[1]) || undefined,
					});
					return items;
				}, [])
			: [],
	};

	const divisions: CompetitionRegistrationDivision[] = registrationTable
		? parseRegistrationDivisions(
				registrationTable,
				dateFormat,
				lang?.registered,
				lang?.registration_name,
			)
		: [];

	return { conditions, divisions };
}

function parsePageLang(doc: Document): Record<string, string> | undefined {
	const script = Array.from(doc.querySelectorAll("script:not([src])")).find(
		(entry) => (entry.textContent ?? "").includes("window.lang"),
	);
	if (!script) return undefined;
	const text = script.textContent ?? "";
	const candidates = [
		text.match(/window\.lang\s*=\s*(\{[\s\S]*\});/),
		text.match(/window\.lang\s*=\s*(\{[\s\S]*?\});/),
	];
	for (const match of candidates) {
		if (!match) continue;
		try {
			return JSON.parse(match[1]) as Record<string, string>;
		} catch {
			// Try the next, less greedy capture.
		}
	}
	return undefined;
}

function parseRegistrationDivisions(
	table: Element,
	dateFormat: Parameters<typeof parseDateTime>[1],
	registeredColumnLabel?: string,
	nameColumnLabel?: string,
): CompetitionRegistrationDivision[] {
	const heads = Array.from(table.querySelectorAll("thead"));
	const columns = heads[0]
		? Array.from(heads[0].querySelectorAll("th")).map(text)
		: tableColumns(table);
	const registeredIndex = columns.findIndex(
		(column) =>
			(registeredColumnLabel && column === registeredColumnLabel) ||
			/registered/i.test(column),
	);
	const registeredAtIndex =
		registeredIndex >= 0 ? registeredIndex : Math.max(columns.length - 1, 0);
	const firstHeaderCells = heads[0]?.querySelectorAll("th") ?? [];
	const firstHeaderLabel = text(firstHeaderCells[1]);
	const firstHeadIsColumns =
		text(firstHeaderCells[0]) !== "" ||
		firstHeaderLabel === "" ||
		/^(name|player)$/i.test(firstHeaderLabel) ||
		(nameColumnLabel !== undefined && firstHeaderLabel === nameColumnLabel);

	const { groups } = readHeaderGroups(table, firstHeadIsColumns);
	const bodyRows = tableBodyRows(table);
	const effectiveGroups =
		groups.length > 0
			? groups
			: bodyRows.length > 0
				? [{ label: "", playerCount: undefined, rows: bodyRows }]
				: [];

	return effectiveGroups.map((group) => ({
		name: group.label || "All",
		playerCount: group.playerCount ?? (group.label ? undefined : group.rows.length),
		players: group.rows.reduce<CompetitionRegistrationDivision["players"]>(
			(players, row) => {
				const cells = tableCells(row);
				if (cells.length < 2) return players;
				const nameCell = cells[1];
				const name = text(nameCell);
				if (!name) return players;
				const registeredAtLabel =
					columns.length > 0 ? text(cells[registeredAtIndex]) : "";
				players.push({
					position: text(cells[0]),
					name,
					playerId: idFromHref(
						nameCell
							.querySelector("a[href*='/player/']")
							?.getAttribute("href"),
						"player",
					),
					registeredAt: parseDateTime(registeredAtLabel, dateFormat),
					registeredAtLabel: registeredAtLabel || undefined,
				});
				return players;
			},
			[],
		),
	}));
}

function parseCompetitionStats(
	doc: Document,
	view: string,
): CompetitionStats {
	const table =
		doc.querySelector(".overview table.data") ?? doc.querySelector("table.data");
	if (!table) {
		return { view, columns: [], rows: [] };
	}

	const columns = tableColumns(table);
	const rows = tableBodyRows(table).reduce<CompetitionStatRow[]>(
		(entries, row) => {
			const cells = tableCells(row);
			if (cells.length === 0) return entries;
			const nameCell = cells[1];
			const name = text(nameCell);
			entries.push({
				position: text(cells[0]) || undefined,
				name: name || undefined,
				playerId: idFromHref(
					nameCell?.querySelector("a[href*='/player/']")?.getAttribute("href"),
					"player",
				),
				values: cells.slice(2).map(text),
			});
			return entries;
		},
		[],
	);

	return { view, columns, rows };
}

function readAdminRows(
	doc: Document,
	selector: string,
	url: string,
): unknown[][] {
	const value = attr(doc.querySelector(selector), "value");
	if (!value) return [];
	try {
		const parsed: unknown = JSON.parse(value);
		return Array.isArray(parsed)
			? (parsed.filter((row) => Array.isArray(row)) as unknown[][])
			: [];
	} catch {
		throw new MetrixParseError(
			"admin players",
			`Invalid JSON in ${selector}`,
			url,
		);
	}
}

function readAdminColumns(
	doc: Document,
): Record<string, string | number | null> | undefined {
	const value = attr(doc.querySelector("#id_columns_to_show"), "value");
	if (!value) return undefined;
	try {
		const parsed: unknown = JSON.parse(value);
		return parsed && typeof parsed === "object" && !Array.isArray(parsed)
			? (parsed as Record<string, string | number | null>)
			: undefined;
	} catch {
		return undefined;
	}
}

function adminCell(value: unknown): string | undefined {
	if (value === null || value === undefined) return undefined;
	const cell = String(value).trim();
	return cell || undefined;
}

function adminNumber(value: unknown): number | undefined {
	if (typeof value === "number") {
		return Number.isFinite(value) ? value : undefined;
	}
	if (typeof value !== "string" || !value) return undefined;
	return numberFrom(value);
}

function adminFlag(value: unknown): boolean | undefined {
	if (value === null || value === undefined) return undefined;
	if (typeof value === "number") return value !== 0;
	const normalized = String(value).trim().toLowerCase();
	if (
		normalized === "" ||
		normalized === "0" ||
		normalized === "false" ||
		normalized === "no"
	) {
		return false;
	}
	return true;
}

function adminRaw(value: unknown): string | number | undefined {
	if (value === null || value === undefined || value === "") return undefined;
	return typeof value === "number" ? value : String(value);
}

function parseAdminPlayer(row: unknown[]): CompetitionAdminPlayer {
	return {
		scorecardId: adminCell(row[0]) ?? "",
		name: adminCell(row[1]) ?? "",
		country: adminCell(row[2]),
		gender: adminCell(row[3]),
		rating: adminNumber(row[4]),
		class: adminCell(row[5]),
		group: adminCell(row[6]),
		dnf: adminFlag(row[8]),
		pdga: adminCell(row[9]),
		penalty: adminNumber(row[10]),
		canMark: adminFlag(row[11]),
		club: adminCell(row[12]),
		pdgaRating: adminNumber(row[13]),
	};
}

function parseAdminRegistration(
	row: unknown[],
): CompetitionAdminRegistration {
	return {
		scorecardId: adminCell(row[0]) ?? "",
		name: adminCell(row[1]) ?? "",
		email: adminCell(row[2]),
		club: adminCell(row[3]),
		birthyear: adminNumber(row[4]),
		phone: adminCell(row[5]),
		paid: adminFlag(row[6]),
		wildcard: adminFlag(row[7]),
		confirmed: adminFlag(row[8]),
		waitingListEnd: adminFlag(row[9]),
		comment: adminCell(row[10]),
		food: adminCell(row[11]),
		waitingList: adminRaw(row[12]),
		edglStatus: adminCell(row[13]),
		checkin: adminFlag(row[15]),
		previousCheckin: adminRaw(row[16]),
	};
}

function parseAdminGroup(row: unknown[]): CompetitionAdminGroup {
	return {
		scorecardId: adminCell(row[0]) ?? "",
		name: adminCell(row[1]) ?? "",
		gender: adminCell(row[2]),
		class: adminCell(row[3]),
		previousResult: adminNumber(row[4]),
		group: adminCell(row[5]),
		groupFix: adminFlag(row[6]),
		checkin: adminFlag(row[7]),
		previousCheckin: adminRaw(row[8]),
		canMark: adminFlag(row[9]),
		order: adminNumber(row[10]),
		paid: adminFlag(row[11]),
	};
}

function parseAdminResult(row: unknown[]): CompetitionAdminResult {
	return {
		scorecardId: adminCell(row[0]) ?? "",
		name: adminCell(row[1]) ?? "",
		class: adminCell(row[2]),
		roundResult: adminNumber(row[3]),
		totalResult: adminNumber(row[4]),
		penalty: adminNumber(row[5]),
		dnf: adminFlag(row[6]),
		dns: adminFlag(row[7]),
		suddenDeath: adminRaw(row[8]),
		notes: adminCell(row[9]),
		position: adminNumber(row[10]),
		dnf2: adminRaw(row[11]),
	};
}
