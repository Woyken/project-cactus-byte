import { MetrixError, type MetrixClient, type QueryParams } from "../client";
import { decodeHtmlEntities, numberFrom, text } from "../dom";
import type {
	ApiBagtagPlayer,
	ApiBasket,
	ApiClub,
	ApiCompetitionGroup,
	ApiCompetitionRef,
	ApiCompetitionResult,
	ApiCompetitionSummary,
	ApiCourse,
	ApiCourseDetails,
	ApiGroupsHtml,
	ApiPlayer,
	ApiPlayerHoleResult,
	ApiPlayerResult,
	ApiPlayerStatCompetition,
	ApiTrack,
	ApiWordpressFilters,
} from "../types";

export interface ApiResultOptions {
	class?: string;
	group?: string;
	code?: string;
}

export interface ApiCompetitionFilters {
	date1: string;
	date2: string;
	countryCode: string;
	code?: string;
}

export interface ApiCourseFilters {
	countryCode: string;
	name?: string;
}

export interface ApiClubFilters {
	countryCode: string;
	name?: string;
	associationId?: string;
	code?: string;
}

export class ApiResource {
	constructor(private readonly client: MetrixClient) {}

	async result(
		id: string,
		options: ApiResultOptions = {},
	): Promise<ApiCompetitionResult> {
		const params: QueryParams = {
			content: "result",
			id,
			class: options.class,
			group: options.group,
			code: options.code ?? this.client.integrationCode,
		};
		const raw = await this.get<{ Competition?: unknown; Errors?: unknown }>(
			params,
		);
		const competition = asRecord(raw.Competition);
		if (Object.keys(competition).length === 0) {
			throw errorsToError(
				raw.Errors,
				"No competition result returned",
				this.client.url("api.php", params),
			);
		}
		return parseCompetitionResult(competition);
	}

	async resultHtml(
		id: string,
		options: ApiResultOptions = {},
	): Promise<string> {
		return this.client.getText("api.php", {
			content: "result_html",
			id,
			class: options.class,
			group: options.group,
			code: options.code ?? this.client.integrationCode,
		});
	}

	async competitions(
		filters: ApiCompetitionFilters,
	): Promise<ApiCompetitionSummary[]> {
		const raw = await this.get<{ Competitions?: unknown; Errors?: unknown }>({
			content: "competitions",
			date1: filters.date1,
			date2: filters.date2,
			country_code: filters.countryCode,
			code: filters.code ?? this.requireCode(),
		});
		return asArray(raw.Competitions).map(parseCompetitionSummary);
	}

	async courses(filters: ApiCourseFilters): Promise<ApiCourse[]> {
		const raw = await this.get<{ courses?: unknown; Errors?: unknown }>({
			content: "courses_list",
			country_code: filters.countryCode,
			name: filters.name,
		});
		return asArray(raw.courses).map(parseCourse);
	}

	async course(id: string, code?: string): Promise<ApiCourseDetails> {
		const params: QueryParams = {
			content: "course",
			id,
			code: code ?? this.requireCode(),
		};
		const raw = await this.get<{
			course?: unknown;
			baskets?: unknown;
			Errors?: unknown;
		}>(params);
		const course = asRecord(raw.course);
		if (Object.keys(course).length === 0) {
			throw errorsToError(
				raw.Errors,
				"No course returned",
				this.client.url("api.php", params),
			);
		}
		return {
			course: parseCourse(course),
			baskets: asArray(raw.baskets).map(parseBasket),
		};
	}

	async bagtagList(id: string): Promise<ApiBagtagPlayer[]> {
		const raw = await this.get<{ players?: unknown; Errors?: unknown }>({
			content: "bagtag_list",
			id,
		});
		return asArray(raw.players).map(parseBagtagPlayer);
	}

	async wordpressFilters(
		competitionId: string,
	): Promise<ApiWordpressFilters> {
		const raw = await this.get<{
			players?: unknown;
			players_count?: unknown;
			classes?: unknown;
			classes_count?: unknown;
			groups?: unknown;
			groups_count?: unknown;
			competitions?: unknown;
			Errors?: unknown;
		}>({
			content: "wordpress_filters",
			competition_id: competitionId,
		});
		const competition = asRecord(raw.competitions);
		return {
			players: asArray(raw.players)
				.map((entry) => stringValue(asRecord(entry).Name))
				.filter(Boolean),
			playersCount: scalarNumber(raw.players_count),
			classes: asArray(raw.classes)
				.map((entry) => stringValue(asRecord(entry).Name))
				.filter(Boolean),
			classesCount: scalarNumber(raw.classes_count),
			groups: asArray(raw.groups).map((entry) => {
				const record = asRecord(entry);
				return {
					number: scalarNumber(record.Number) ?? 0,
					time: optionalString(record.Time),
				};
			}),
			groupsCount: scalarNumber(raw.groups_count),
			competition:
				Object.keys(competition).length > 0
					? parseCompetitionRef(competition)
					: undefined,
		};
	}

	async groupsHtml(competitionId: string): Promise<ApiGroupsHtml> {
		const params = {
			content: "groups_html",
			id: competitionId,
		};
		const body = await this.client.getText("api.php", params);
		const trimmed = body.trim();
		if (trimmed.startsWith("{")) {
			let raw: Record<string, unknown> = {};
			try {
				raw = JSON.parse(trimmed) as Record<string, unknown>;
			} catch {
				// Fall through to the generic error.
			}
			throw errorsToError(
				raw.Errors,
				`No groups returned: ${trimmed.slice(0, 120)}`,
				this.client.url("api.php", params),
			);
		}
		const doc = this.client.parseFragment(body);
		return { html: body, groups: parseGroupsTable(doc) };
	}

	async groupsCount(competitionId: string): Promise<number> {
		const raw = await this.get<{ groups_count?: unknown }>({
			content: "wordpress_groups",
			competition_id: competitionId,
		});
		return numberFrom(raw.groups_count as string | number) ?? 0;
	}

	async myCompetitions(code?: string): Promise<string[]> {
		const params = {
			content: "my_competitions",
			code: code ?? this.requireCode(),
		};
		const raw = await this.get<{
			my_competitions?: unknown;
			Errors?: unknown;
		}>(params);
		if (!Array.isArray(raw.my_competitions)) {
			throw new MetrixError(
				"Invalid integration code or no my_competitions data",
				this.client.url("api.php", params),
			);
		}
		return raw.my_competitions.map((value) => String(value));
	}

	async player(id: string, code?: string): Promise<ApiPlayer> {
		const params: QueryParams = {
			content: "player",
			id,
			code: code ?? this.requireCode(),
		};
		const raw = await this.get<{
			ID?: unknown;
			Errors?: unknown;
		}>(params);
		if (raw.ID === undefined) {
			throw errorsToError(
				raw.Errors,
				"No player returned",
				this.client.url("api.php", params),
			);
		}
		return parsePlayer(raw);
	}

	async playerStat(playerId: string): Promise<ApiPlayerStatCompetition[]> {
		const raw = await this.get<{ Competitions?: unknown; Errors?: unknown }>({
			content: "player_stat",
			player_id: playerId,
		});
		return asArray(raw.Competitions).map(parsePlayerStatCompetition);
	}

	async clubs(filters: ApiClubFilters): Promise<ApiClub[]> {
		const raw = await this.get<{ clubs?: unknown; Errors?: unknown }>({
			content: "clubs",
			country_code: filters.countryCode,
			name: filters.name,
			association_id: filters.associationId,
			code: filters.code ?? this.requireCode(),
		});
		return asArray(raw.clubs).map(parseClub);
	}

	private async get<T extends Record<string, unknown>>(
		params: QueryParams,
	): Promise<T> {
		const raw = await this.client.getJson<T>("api.php", params);
		const errors = asArray(raw.Errors).map(String).filter(Boolean);
		if (errors.length > 0) {
			throw new MetrixError(errors.join("; "), this.client.url("api.php", params));
		}
		return raw;
	}

	private requireCode(): string {
		const code = this.client.integrationCode;
		if (!code) {
			throw new MetrixError(
				"Metrix API integration code is required for this method",
			);
		}
		return code;
	}
}

function asRecord(value: unknown): Record<string, unknown> {
	return value && typeof value === "object" && !Array.isArray(value)
		? (value as Record<string, unknown>)
		: {};
}

function asArray(value: unknown): unknown[] {
	return Array.isArray(value) ? value : [];
}

function optionalString(value: unknown): string | undefined {
	return value === undefined || value === null || value === ""
		? undefined
		: decodeHtmlEntities(String(value));
}

function stringValue(value: unknown): string {
	return decodeHtmlEntities(String(value ?? ""));
}

function errorsToError(
	errors: unknown,
	fallback: string,
	url?: string,
): MetrixError {
	const message = asArray(errors).map(String).filter(Boolean).join("; ");
	return new MetrixError(message || fallback, url);
}

function parseCompetitionSummary(raw: unknown): ApiCompetitionSummary {
	const record = asRecord(raw);
	return {
		id: String(record.ID ?? ""),
		parentId: optionalString(record.ParentID),
		name: stringValue(record.Name),
		pdgaType: optionalString(record.PdgaType),
		tourDateStart: optionalString(record.TourDateStart),
		tourDateEnd: optionalString(record.TourDateEnd),
		date: optionalString(record.Date),
		time: optionalString(record.Time),
		comment: optionalString(record.Comment),
		courseName: optionalString(record.CourseName),
		courseId: optionalString(record.CourseID),
		recordType: optionalString(record.RecordType),
		playersCount: numberFrom(record.PlayersCount as string | number),
		visibility: optionalString(record.Visibility),
		registrationStartDate: optionalString(record.RegistrationStartDate),
		registrationStartTime: optionalString(record.RegistrationStartTime),
		registrationEndDate: optionalString(record.RegistrationEndDate),
		registrationEndTime: optionalString(record.RegistrationEndTime),
		registrationTimezone: optionalString(record.RegistrationTimezone),
		raw: record,
	};
}

function parseTrack(raw: unknown): ApiTrack {
	const record = asRecord(raw);
	return {
		number: String(record.Number ?? ""),
		numberAlt: optionalString(record.NumberAlt),
		par: numberFrom(record.Par as string | number),
		raw: record,
	};
}

function parseHoleResult(raw: unknown): ApiPlayerHoleResult {
	const record = asRecord(raw);
	return {
		result: optionalString(record.Result),
		diff: numberFrom(record.Diff as string | number),
		bue: optionalString(record.BUE),
		grh: optionalString(record.GRH),
		ocp: optionalString(record.OCP),
		icp: optionalString(record.ICP),
		ibp: optionalString(record.IBP),
		penalties: optionalString(record.PEN),
		raw: record,
	};
}

function parsePlayerResult(raw: unknown): ApiPlayerResult {
	const record = asRecord(raw);
	return {
		userId: optionalString(record.UserID),
		scorecardId: optionalString(record.ScorecardID),
		name: stringValue(record.Name),
		className: optionalString(record.ClassName),
		countryCode: optionalString(record.CountryCode),
		group: optionalString(record.Group),
		playerResults: asArray(record.PlayerResults).map(parseHoleResult),
		penalty: optionalString(record.Penalty),
		sum: numberFrom(record.Sum as string | number),
		diff: numberFrom(record.Diff as string | number),
		dnf:
			record.DNF === true || record.DNF === 1 || record.DNF === "1"
				? true
				: undefined,
		bueTotal: optionalString(record.BUETotal),
		grhTotal: optionalString(record.GRHTotal),
		ocpTotal: optionalString(record.OCPTotal),
		icpTotal: optionalString(record.ICPTotal),
		ibpTotal: optionalString(record.IBPTotal),
		penaltiesTotal: optionalString(record.PenaltiesTotal),
		previousRoundsSum: numberFrom(
			record.PreviousRoundsSum as string | number,
		),
		previousRoundsDiff: numberFrom(
			record.PreviousRoundsDiff as string | number,
		),
		place: numberFrom(record.Place as string | number),
		orderNumber: numberFrom(record.OrderNumber as string | number),
		raw: record,
	};
}

function parseCompetitionResult(raw: unknown): ApiCompetitionResult {
	const record = asRecord(raw);
	return {
		id: String(record.ID ?? ""),
		name: stringValue(record.Name),
		type: optionalString(record.Type),
		date: optionalString(record.Date),
		time: optionalString(record.Time),
		comment: optionalString(record.Comment),
		courseName: optionalString(record.CourseName),
		courseId: optionalString(record.CourseID),
		metrixMode: optionalString(record.MetrixMode),
		weeklyHc: record.WeeklyHC,
		tracks: asArray(record.Tracks).map(parseTrack),
		results: asArray(record.Results).map(parsePlayerResult),
		subCompetitions: asArray(record.SubCompetitions).map(
			parseCompetitionSummary,
		),
		raw: record,
	};
}

function parseCourse(raw: unknown): ApiCourse {
	const record = asRecord(raw);
	return {
		id: String(record.ID ?? ""),
		parentId: optionalString(record.ParentID),
		name: stringValue(record.Name),
		fullName: optionalString(record.Fullname),
		type: optionalString(record.Type),
		countryCode: optionalString(record.CountryCode),
		area: optionalString(record.Area),
		city: optionalString(record.City),
		location: optionalString(record.Location),
		latitude: numberFrom((record.Lat ?? record.X) as string | number),
		longitude: numberFrom((record.Lng ?? record.Y) as string | number),
		endDate: optionalString(record.Enddate),
		ratingValue1: numberFrom(record.RatingValue1 as string | number),
		ratingResult1: numberFrom(record.RatingResult1 as string | number),
		ratingValue2: numberFrom(record.RatingValue2 as string | number),
		ratingResult2: numberFrom(record.RatingResult2 as string | number),
		raw: record,
	};
}

function parsePlayerStatCompetition(
	raw: unknown,
): ApiPlayerStatCompetition {
	const record = asRecord(raw);
	return {
		id: String(record.ID ?? ""),
		parentId: optionalString(record.ParentID),
		name: stringValue(record.Name),
		type: optionalString(record.Type),
		date: optionalString(record.Date),
		time: optionalString(record.Time),
		courseName: optionalString(record.CourseName),
		sumResult: numberFrom(record.SumResult as string | number),
		sumPar: numberFrom(record.SumPar as string | number),
		raw: record,
	};
}

function parsePlayer(raw: unknown): ApiPlayer {
	const record = asRecord(raw);
	return {
		id: numberFrom(record.ID as string | number),
		name: optionalString(record.Name),
		firstName: optionalString(record.FirstName),
		lastName: optionalString(record.LastName),
		nickname: optionalString(record.Nickname),
		gender: optionalString(record.Gender),
		rating: numberFrom(record.Rating as string | number),
		quickRating: numberFrom(record.QuickRating as string | number),
		ratingCalculatedOn: optionalString(record.RatingCalculatedOn),
		raw: record,
	};
}

function parseBasket(raw: unknown): ApiBasket {
	const record = asRecord(raw);
	return {
		number: String(record.Number ?? ""),
		numberAlt: optionalString(record.NumberAlt),
		par: numberFrom(record.Par as string | number),
		length: numberFrom(record.Length as string | number),
		unit: optionalString(record.Unit),
		teeLat: numberFrom(record.TeeLat as string | number),
		teeLng: numberFrom(record.TeeLng as string | number),
		basketLat: numberFrom(record.BasketLat as string | number),
		basketLng: numberFrom(record.BasketLng as string | number),
		raw: record,
	};
}

function parseBagtagPlayer(raw: unknown): ApiBagtagPlayer {
	const record = asRecord(raw);
	return {
		number: numberFrom(record.Number as string | number),
		name: stringValue(record.Name),
		rating: numberFrom(record.Rating as string | number),
		lastNumber: numberFrom(record.LastNumber as string | number),
		raw: record,
	};
}

function parseClub(raw: unknown): ApiClub {
	const record = asRecord(raw);
	return {
		id: String(record.ID ?? ""),
		name: stringValue(record.Name),
		officialName: optionalString(record.OfficialName),
		state: optionalString(record.State),
		county: optionalString(record.County),
		city: optionalString(record.City),
		address: optionalString(record.Address),
		website: optionalString(record.Www),
		associationId: optionalString(record.AssociationID),
		raw: record,
	};
}

function scalarNumber(value: unknown): number | undefined {
	if (typeof value === "number") {
		return Number.isFinite(value) ? value : undefined;
	}
	if (typeof value === "string") return numberFrom(value);
	return undefined;
}

function parseCompetitionRef(raw: unknown): ApiCompetitionRef {
	const record = asRecord(raw);
	return {
		id: String(record.ID ?? ""),
		name: stringValue(record.Name),
		subCompetitions: asArray(record.SubCompetitions).map(parseCompetitionRef),
	};
}

function parseGroupsTable(doc: Document): ApiCompetitionGroup[] {
	const groups: ApiCompetitionGroup[] = [];
	let current: Array<ApiCompetitionGroup | undefined> = [];

	for (const row of Array.from(doc.querySelectorAll("tr"))) {
		const cells = Array.from(row.querySelectorAll("td"));
		if (cells.length === 0) continue;

		if (
			cells.some((cell) =>
				/^\d+$/.test(text(cell.querySelector("b"))),
			)
		) {
			current = cells.map((cell) => {
				const number = text(cell.querySelector("b"));
				if (!number) return undefined;
				const group: ApiCompetitionGroup = { number, players: [] };
				groups.push(group);
				return group;
			});
			continue;
		}

		cells.forEach((cell, index) => {
			const name = text(cell);
			const group = current[index];
			if (name && group) group.players.push(name);
		});
	}

	return groups;
}
