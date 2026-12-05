import { createFileRoute } from "@tanstack/solid-router";
import { useQuery } from "@tanstack/solid-query";
import { createSignal, For, Show } from "solid-js";

import { createMetrixClient, MetrixAuthError } from "~/api/metrix";

export const Route = createFileRoute("/demo/tanstack-query")({
	component: MetrixJsonViewer,
});

type Resource =
	| "detail"
	| "results"
	| "registration"
	| "registration-list"
	| "info"
	| "beh"
	| "throws"
	| "scorecards"
	| "scorecard"
	| "competitions"
	| "competitions-list"
	| "api-result"
	| "api-courses"
	| "api-wordpress-filters"
	| "api-groups-html"
	| "api-groups-count"
	| "api-player-stat"
	| "api-bagtag-list"
	| "course-rating"
	| "course-map"
	| "player"
	| "player-top"
	| "player-rating"
	| "player-activity"
	| "player-accuracy"
	| "course"
	| "courses-search"
	| "courses-rounds"
	| "club"
	| "clubs-search"
	| "clubs-statistics"
	| "bagtags-search"
	| "bagtag"
	| "bagtag-history"
	| "search"
	| "associations"
	| "dashboard";

const client = createMetrixClient();

const resourceOptions: { value: Resource; label: string }[] = [
	{ value: "detail", label: "Competition" },
	{ value: "results", label: "Results" },
	{ value: "registration", label: "Registration" },
	{ value: "registration-list", label: "Registration list (TD)" },
	{ value: "info", label: "Info tab" },
	{ value: "beh", label: "BUE stats" },
	{ value: "throws", label: "Throws viewer" },
	{ value: "scorecards", label: "Scorecards" },
	{ value: "scorecard", label: "Scorecard fragment" },
	{ value: "competitions", label: "Competition search" },
	{ value: "competitions-list", label: "Competition list" },
	{ value: "api-result", label: "API result (JSON)" },
	{ value: "api-courses", label: "API courses list" },
	{ value: "api-wordpress-filters", label: "API event filters" },
	{ value: "api-groups-html", label: "API groups table" },
	{ value: "api-groups-count", label: "API groups count" },
	{ value: "api-player-stat", label: "API player round history" },
	{ value: "api-bagtag-list", label: "API bagtag list" },
	{ value: "course-rating", label: "Course rating" },
	{ value: "course-map", label: "Course map" },
	{ value: "player", label: "Player" },
	{ value: "player-top", label: "Player top 100" },
	{ value: "player-rating", label: "Player rating history" },
	{ value: "player-activity", label: "Player activity" },
	{ value: "player-accuracy", label: "Player accuracy" },
	{ value: "course", label: "Course" },
	{ value: "courses-search", label: "Course search" },
	{ value: "courses-rounds", label: "Course rounds stats" },
	{ value: "club", label: "Club" },
	{ value: "clubs-search", label: "Club search" },
	{ value: "clubs-statistics", label: "Club statistics" },
	{ value: "bagtags-search", label: "Bagtag search" },
	{ value: "bagtag", label: "Bagtag" },
	{ value: "bagtag-history", label: "Bagtag history" },
	{ value: "search", label: "Global search" },
	{ value: "associations", label: "Associations" },
	{ value: "dashboard", label: "Dashboard section" },
];

function competitionIdFromLocation(): string {
	if (typeof location === "undefined") return "3183220";
	return location.pathname.match(/^\/(\d+)/)?.[1] ?? "3183220";
}

function MetrixJsonViewer() {
	const [resource, setResource] = createSignal<Resource>("detail");
	const [competitionId, setCompetitionId] = createSignal(
		competitionIdFromLocation(),
	);
	const [entityId, setEntityId] = createSignal("206794");
	const [secondaryId, setSecondaryId] = createSignal("68663");
	const [queryText, setQueryText] = createSignal("Andrius");

	const selectResource = (next: Resource) => {
		setResource(next);
		if (next === "player" || next === "player-top") setEntityId("206794");
		if (
			next === "player-rating" ||
			next === "player-activity" ||
			next === "player-accuracy" ||
			next === "api-player-stat"
		) {
			setEntityId("206794");
		}
		if (
			next === "course" ||
			next === "course-map" ||
			next === "course-rating"
		) {
			setEntityId("37425");
		}
		if (next === "club") setEntityId("38");
		if (next === "registration-list") setCompetitionId("3847493");
		if (
			next === "api-wordpress-filters" ||
			next === "api-groups-html" ||
			next === "api-groups-count"
		) {
			setCompetitionId("3832133");
		}
		if (next === "bagtag" || next === "api-bagtag-list") setEntityId("2");
		if (next === "bagtag-history") {
			setEntityId("2");
			setSecondaryId("68663");
		}
	};

	const needsCompetition = () =>
		resource() === "detail" ||
		resource() === "results" ||
		resource() === "registration" ||
		resource() === "registration-list" ||
		resource() === "info" ||
		resource() === "beh" ||
		resource() === "throws" ||
		resource() === "scorecards" ||
		resource() === "scorecard" ||
		resource() === "api-result" ||
		resource() === "api-wordpress-filters" ||
		resource() === "api-groups-html" ||
		resource() === "api-groups-count";

	const needsEntity = () =>
		resource() === "player" ||
		resource() === "player-top" ||
		resource() === "player-rating" ||
		resource() === "player-activity" ||
		resource() === "player-accuracy" ||
		resource() === "course" ||
		resource() === "course-map" ||
		resource() === "course-rating" ||
		resource() === "club" ||
		resource() === "bagtag" ||
		resource() === "bagtag-history" ||
		resource() === "api-bagtag-list" ||
		resource() === "api-player-stat";

	const needsSecondary = () => resource() === "bagtag-history";

	const needsQuery = () => resource() === "search";

	const entityLabel = () => {
		if (
			resource() === "player" ||
			resource().startsWith("player-") ||
			resource() === "api-player-stat"
		) {
			return "Player ID";
		}
		if (
			resource() === "course" ||
			resource() === "course-map" ||
			resource() === "course-rating"
		) {
			return "Course ID";
		}
		if (resource() === "club") return "Club ID";
		if (
			resource() === "bagtag" ||
			resource() === "bagtag-history" ||
			resource() === "api-bagtag-list"
		) {
			return "Bagtag ID";
		}
		return "Entity ID";
	};

	const query = useQuery(() => ({
		queryKey: [
			"metrix-json",
			resource(),
			competitionId(),
			entityId(),
			secondaryId(),
			queryText(),
		],
		queryFn: async () => {
			switch (resource()) {
				case "detail":
					return client.competition.get(competitionId());
				case "results":
					return client.competition.results(competitionId());
				case "registration":
					return client.competition.registration(competitionId());
				case "registration-list":
					return client.competition.registrationList(competitionId());
				case "info":
					return client.competition.info(competitionId());
				case "beh":
					return client.competition.stats(competitionId(), "beh");
				case "throws":
					return client.competition.throws(competitionId());
				case "scorecards":
					return client.competition.scorecards(competitionId());
				case "scorecard":
					return client.competition.scorecard(competitionId());
				case "competitions":
					return client.competitions.search({});
				case "competitions-list":
					return client.competitions.search({ view: "list" });
				case "api-result":
					return client.api.result(competitionId());
				case "api-courses":
					return client.api.courses({ countryCode: "LT" });
				case "api-wordpress-filters":
					return client.api.wordpressFilters(competitionId());
				case "api-groups-html":
					return client.api.groupsHtml(competitionId());
				case "api-groups-count":
					return client.api.groupsCount(competitionId());
				case "api-player-stat":
					return client.api.playerStat(entityId());
				case "api-bagtag-list":
					return client.api.bagtagList(entityId());
				case "course-rating":
					return client.course.rating(entityId());
				case "course-map":
					return client.course.map(entityId());
				case "player":
					return client.player.get(entityId());
				case "player-top":
					return client.player.top({});
				case "player-rating":
					return client.player.ratingHistory(entityId());
				case "player-activity":
					return client.player.activity(entityId());
				case "player-accuracy":
					return client.player.accuracy(entityId());
				case "course":
					return client.course.get(entityId());
				case "courses-search":
					return client.courses.search({});
				case "courses-rounds":
					return client.courses.roundsStats({
						countryCode: "LT",
						year: 2026,
						month: 11,
					});
				case "club":
					return client.club.get(entityId());
				case "clubs-search":
					return client.clubs.search({});
				case "clubs-statistics":
					return client.clubs.statistics();
				case "bagtags-search":
					return client.bagtags.search({});
				case "bagtag":
					return client.bagtags.get(entityId());
				case "bagtag-history":
					return client.bagtags.history(entityId(), secondaryId());
				case "search":
					return client.search.global(queryText());
				case "associations":
					return client.associations.list();
				case "dashboard":
					return client.dashboard.section("metrix_rating_json");
			}
		},
		retry: false,
		staleTime: 60_000,
	}));

	const errorMessage = () => {
		if (query.error instanceof MetrixAuthError) {
			return "Sign in at discgolfmetrix.com to use this resource.";
		}
		return String((query.error as Error)?.message ?? query.error);
	};

	return (
		<div class="p-4 space-y-4">
			<div>
				<h1 class="text-2xl font-semibold">Metrix JSON</h1>
				<p class="text-sm text-muted-foreground">
					Parsed from the current discgolfmetrix.com session. Change the IDs or
					pick another resource.
				</p>
			</div>

			<label class="flex flex-col gap-1 text-sm">
				<span>Resource</span>
				<select
					class="h-9 w-full max-w-md rounded-md border bg-background px-3"
					value={resource()}
					onChange={(event) =>
						selectResource(event.currentTarget.value as Resource)
					}
				>
					<For each={resourceOptions}>
						{(option) => <option value={option.value}>{option.label}</option>}
					</For>
				</select>
			</label>

			<div class="flex flex-wrap items-end gap-3">
				<Show when={needsCompetition()}>
					<label class="flex flex-col gap-1 text-sm">
						<span>Competition ID</span>
						<input
							class="h-9 w-48 rounded-md border bg-background px-3"
							value={competitionId()}
							onInput={(event) => setCompetitionId(event.currentTarget.value)}
						/>
					</label>
				</Show>

				<Show when={needsEntity()}>
					<label class="flex flex-col gap-1 text-sm">
						<span>{entityLabel()}</span>
						<input
							class="h-9 w-48 rounded-md border bg-background px-3"
							value={entityId()}
							onInput={(event) => setEntityId(event.currentTarget.value)}
						/>
					</label>
				</Show>

				<Show when={needsSecondary()}>
					<label class="flex flex-col gap-1 text-sm">
						<span>Player ID</span>
						<input
							class="h-9 w-48 rounded-md border bg-background px-3"
							value={secondaryId()}
							onInput={(event) => setSecondaryId(event.currentTarget.value)}
						/>
					</label>
				</Show>

				<Show when={needsQuery()}>
					<label class="flex flex-col gap-1 text-sm">
						<span>Search query</span>
						<input
							class="h-9 w-48 rounded-md border bg-background px-3"
							value={queryText()}
							onInput={(event) => setQueryText(event.currentTarget.value)}
						/>
					</label>
				</Show>
			</div>

			<Show when={query.isLoading}>
				<div class="text-sm text-muted-foreground">Loading…</div>
			</Show>

			<Show when={query.isError}>
				<div class="rounded-md border border-red-300 bg-red-50 p-3 text-sm text-red-700">
					{errorMessage()}
				</div>
			</Show>

			<Show when={query.data}>
				<pre class="max-h-[70vh] overflow-auto rounded-md border bg-muted p-4 text-xs">
					{JSON.stringify(query.data, null, 2)}
				</pre>
			</Show>
		</div>
	);
}
