# Metrix client

A typed, same-origin client for the public DiscGolfMetrix site. It reuses the
site's own HTML pages, fragment endpoints and internal JSON endpoints, then
normalizes the result into plain JSON models.

The client is intentionally browser-oriented:

- It uses `DOMParser` for HTML pages and fragments.
- It uses `fetch` with `credentials: "same-origin"` so the site session cookie
  is used automatically.
- It must run on `discgolfmetrix.com` (or behind a proxy); the site does not
  send CORS headers.

## Quick start

```ts
import { createMetrixClient } from "~/api/metrix";

const metrix = createMetrixClient({
  // Optional; needed for private competitions, my_competitions and clubs.
  integrationCode: "your-settings-integration-code",
});

const list = await metrix.competitions.search({
  countryCode: "LT",
  view: "list",
  date1: "2026-12-01",
  date2: "2026-12-31",
});

const detail = await metrix.competition.get("3183220");
const results = await metrix.competition.results("3183220");
const course = await metrix.course.get("37425");
const player = await metrix.player.get("206794");
```

Official JSON API:

```ts
const officialResult = await metrix.api.result("3832133");
const officialCompetitions = await metrix.api.competitions({
  date1: "2026-11-01",
  date2: "2026-11-30",
  countryCode: "LT",
});
const officialCourses = await metrix.api.courses({ countryCode: "LT" });
const officialCourse = await metrix.api.course("37425");
const officialPlayer = await metrix.api.player("206794");
const playerRounds = await metrix.api.playerStat("206794");
const filters = await metrix.api.wordpressFilters("3832133");
const groups = await metrix.api.groupsHtml("3832133");
const rounds = await metrix.courses.roundsStats({ countryCode: "LT", year: 2026, month: 11 });
const officialBagtags = await metrix.api.bagtagList("2");
const myCompetitions = await metrix.api.myCompetitions();
const officialClubs = await metrix.api.clubs({ countryCode: "LT" });

const h2h = await metrix.competition.headToHead("3501120", [
  "13945954",
  "13941850",
]);
const rating = await metrix.course.rating("37425");

const comments = await metrix.competition.comments("3832133");
const admin = await metrix.competition.adminPlayers("3847493");
const scores = await metrix.player.courseScores("206794", "49354");
const pdf = await metrix.competition.scorecardPdf("3812058");
const account = await metrix.profile.get();
```

## Read coverage

| Resource | Methods |
|---|---|
| Competitions | `search`, `map`, `countries`, `clubs`, `courses`, `divisions`, `types`, `my` |
| Competition | `get`, `info`, `results`, `registration`, `registrationList`, `stats`, `throws`, `scorecards`, `scorecard`, `comments`, `headToHead`, `playerMetrix`, `shareImage`, `shareScorecardImage`, `scorecardPdf`, `scorecardExcel`, `groupsPdf`, `groupsPrintPdf`, `editLog`, `adminPlayers` |
| Courses | `search`, `map`, `heatmap`, `states`, `areas`, `cities`, `countryCodeFromIso3`, `activePlayers`, `usage`, `roundsStats`, `difficulty` |
| Course | `get`, `map`, `rating`, `throws` |
| Clubs | `search`, `statistics`, `rating` |
| Club | `get`, `activity`, `events` |
| Players | `get`, `me`, `ratingHistory`, `courseScores`, `activity`, `accuracy`, `search`, `top`, `areas`, `cities`, `pdgaLookup` |
| Bagtags | `search`, `get`, `history` |
| Official JSON API | `api.result`, `api.resultHtml`, `api.competitions`, `api.courses`, `api.course`, `api.player`, `api.playerStat`, `api.wordpressFilters`, `api.groupsHtml`, `api.groupsCount`, `api.bagtagList`, `api.myCompetitions`, `api.clubs` |
| Profile | `profile.get` (own settings and contact fields; the integration code is never returned) |
| Other | `search.global`, `associations.list`, `dashboard.section` |

`competition.editLog` only returns rows for competitions the signed-in account
can edit; other accounts and anonymous sessions get an empty array.

`competition.adminPlayers` is TD-only and returns the admin player grids:
general, registration (including e-mail, phone, birth year, payment and
check-in flags), groups, and result-admin flags. `competition.registrationList`
returns the flatter TD registration table, including custom registration
answers and the registration timestamp. Treat both as personal data; non-TD and
anonymous callers get a `MetrixError`.

`api.playerStat` returns a player's full round history, including private
training rounds that the normal event pages hide. Treat it as sensitive even
though the endpoint is public.

## Write coverage

```ts
await metrix.profile.update({ name: "New name", nickname: "nick" });
await metrix.profile.uploadFace(file);
await metrix.profile.uploadCover(file);

await metrix.competition.createTraining({ courseId: "37425", name: "Practice" });
await metrix.competition.createCompetition({ courseId: "37425", name: "Event" });
await metrix.competition.update(id, { name: "Renamed", comment: "Updated" });
await metrix.competition.updateInfo(id, { infoComment: "<p>Event info</p>" });
await metrix.competition.updateDescription(id, { description: "Event description" });

await metrix.competition.registrationOptions(id);
await metrix.competition.register(id, { classId: "optional-division-id" });
await metrix.competition.changeRegistration(id, { classId: "new-division-id" });
await metrix.competition.unregister(id);

await metrix.competition.follow(id, true);
await metrix.course.follow("37425", true);
await metrix.player.follow("206794", true);
await metrix.competition.addComment(id, "Comment text");

await metrix.clubs.join("38");
await metrix.dashboard.likeAnnouncement(announcementId);
await metrix.dashboard.dismissAnnouncement(announcementId);
```

Writes require an authenticated same-origin session. `MetrixClient.post()`
throws `MetrixAuthError` when the server redirects a POST to the login page.
GET-based write helpers call `assertNotLoginPage()` for the same reason.

`competition.updateInfo` and `competition.updateDescription` default to
`language: "en"`; pass another site language code to write that tab.

There are also low-level escape hatches:

```ts
await metrix.postForm(path, { field: "value" }, params);
await metrix.postMultipart(path, formData, params);
await metrix.getBlob(path, params);
await metrix.isAuthenticated();
```

## Locale and dates

- Date parsing follows the account's `date_format` setting. If it is unset, the client uses the account language's site default. Auto-detection runs once from the account page; pass `dateFormat: "d/m/Y" | "m/d/Y" | "d.m.Y" | "Y-m-d" | "Y/m/d"` to override. Anonymous sessions fall back to the auto heuristic (observed default: `m/d/Y`).
- HTML parsers use structural signals (icons, URLs, table positions) instead of translated labels wherever possible.
- Bagtag history distinguishes number-history from player-history lists by whether the entries are numbers, not by their headings.

## Errors

- `MetrixHttpError` — non-2xx response; includes an optional `body` snippet.
- `MetrixAuthError` — session missing or redirected to login.
- `MetrixParseError` — HTML/JSON shape changed.
- `MetrixError` — invalid ID or missing required form.

## Intentionally not covered

The client does not wrap the remaining TD/admin write surface: registration
stages and quotas, groups and tee times, score entry, result-table editing,
sponsors, news, points systems, check-in, event notifications, custom
registration fields, PayPal credentials, course/club/bagtag creation, and
account security or destructive actions (password/email change, account
deletion, event deletion, payment/order flows). These are TD-only,
premium-gated, destructive, or create public data, and many have no safe
cleanup path.

Write GETs such as `create_training=1`, `AddMe=1`, `courseid=`, `Add=1`,
`refresh_course=1` and `delete*` links are never followed by the client.

The CKFinder connector's read commands (file listing and download) are also
not wrapped: it is a third-party file manager, not Metrix domain data.

## Known server-side limitations

Some endpoints exist but return no usable data for some accounts/events:

- `scorecard_server_savecomment.php` can return HTTP 500.
- `api.php?content=competition_player_metrix` can return HTTP 500.
- `draw_scorecard.php` share-image calls can return empty/500.
- `bagtags.history` needs a player id; without it, or when logged out, the server returns the bagtag landing/shell page and the parser returns empty arrays.
- PDF/Excel exports redirect to the event page for old or unsupported events; the client throws `MetrixError` instead of returning an HTML blob.
- `api.groupsHtml` is subject to the same one-year age limit as `api.result`; older events throw. `api.wordpressFilters` and `api.groupsCount` still work for those events.

These are surfaced as normal `MetrixHttpError`/`MetrixParseError` failures.

## Testing

Type check:

```bash
pnpm exec tsc -p src/api/metrix/tsconfig.json
```

The fixture smoke tests live outside the repo because the captured pages
contain third-party player data. They cover competitions, results,
registrations, courses, clubs, players, bagtags, search, stats, throws and
course maps.
