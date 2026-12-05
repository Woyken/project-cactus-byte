import { numberFrom } from "../dom";
import type {
	CourseMap,
	CourseMapTrack,
	ThrowsViewer,
	ThrowsViewerCompetition,
	ThrowsViewerScorecard,
} from "../types";

function asRecord(value: unknown): Record<string, unknown> {
	return value && typeof value === "object" && !Array.isArray(value)
		? (value as Record<string, unknown>)
		: {};
}

function asArray(value: unknown): unknown[] {
	return Array.isArray(value) ? value : [];
}

function asStringArray(value: unknown): string[] {
	return asArray(value).map((item) => String(item));
}

function optionalString(value: unknown): string | undefined {
	return value === undefined || value === null || value === ""
		? undefined
		: String(value);
}

export function parseCourseMap(raw: unknown): CourseMap {
	const record = asRecord(raw);
	const tracks: CourseMapTrack[] = asArray(record.Tracks).map((entry) => {
		const track = asRecord(entry);
		return {
			name: String(track.Name ?? ""),
			nameAlt: optionalString(track.NameAlt),
			par: numberFrom(track.Par as string | number),
			length: numberFrom(track.Length as string | number),
			tee: optionalString(track.Tee),
			basket: optionalString(track.Basket),
			line: asStringArray(track.Line),
			lineSmooth: asStringArray(track.LineSmooth),
			label: optionalString(track.Label),
			raw: track,
		};
	});

	return {
		name: String(record.Name ?? ""),
		centerCoordinates: optionalString(record.CenterCoordinates),
		userId: optionalString(record.UserID),
		hasMap: record.HasMap === "1" || record.HasMap === 1,
		tracks,
		raw: record,
	};
}

function parseThrowsCompetition(raw: unknown): ThrowsViewerCompetition | undefined {
	const record = asRecord(raw);
	if (Object.keys(record).length === 0) return undefined;
	return {
		id: String(record.ID ?? ""),
		parentId: optionalString(record.ParentID),
		countryCode: optionalString(record.CountryCode),
		name: String(record.Name ?? ""),
		fullName: optionalString(record.Fullname),
		courseId: optionalString(record.CourceID),
		courseName: optionalString(record.CourseName),
		locationX: optionalString(record.LocationX),
		locationY: optionalString(record.LocationY),
		useGroups: record.UseGroups === "1" || record.UseGroups === 1,
		useClasses: record.UseClasses === "1" || record.UseClasses === 1,
		date: optionalString(record.Date),
		time: optionalString(record.Time),
		raw: record,
	};
}

function parseThrowsScorecard(raw: unknown): ThrowsViewerScorecard {
	const record = asRecord(raw);
	return {
		id: String(record.ID ?? ""),
		name: String(record.Name ?? ""),
		userId: optionalString(record.UserID),
		status: optionalString(record.Status),
		groupName: optionalString(record.GroupName),
		groupOrder: optionalString(record.GroupOrder),
		image: optionalString(record.Image),
		results: record.Results,
		raw: record,
	};
}

export function parseThrowsViewer(raw: unknown): ThrowsViewer {
	const record = asRecord(raw);
	return {
		competition: parseThrowsCompetition(record.competition),
		course:
			record.course && typeof record.course === "object"
				? parseCourseMap(record.course)
				: undefined,
		scorecards: asArray(record.scorecards).map(parseThrowsScorecard),
		topRatedMapUsers: record.topRatedMapUsers,
		prevRoundsResults: record.prevRoundsResults,
		raw: record,
	};
}
