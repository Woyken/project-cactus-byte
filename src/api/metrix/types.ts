export interface MetrixPagination {
	currentPage: number;
	hasPrevious: boolean;
	hasNext: boolean;
}

export interface MetrixFilterOption {
	code: string;
	id?: string;
	name: string;
	fullName?: string;
	count?: number;
	type?: string;
}

export interface CompetitionSearchFilters {
	name?: string;
	date1?: string;
	date2?: string;
	registrationDate1?: string;
	registrationDate2?: string;
	registrationOpen?: string;
	registrationWillOpen?: string;
	countryCode?: string;
	clubId?: string;
	clubType?: string;
	associationId?: string;
	courseId?: string;
	closeToMe?: string;
	lat?: string;
	lng?: string;
	area?: string;
	city?: string;
	division?: string;
	my?: string;
	myAll?: string;
	type?: string;
	view?: "grid" | "list";
	sortName?: string;
	sortOrder?: string;
	from?: number;
	to?: number;
	page?: string;
}

export interface CompetitionListItemBase {
	id: string;
	name: string;
	type?: string;
	playerCount?: number;
	comments?: string;
	divisions?: string[];
	url: string;
}

export interface CompetitionListEvent extends CompetitionListItemBase {
	itemType: "event";
	startAt?: string;
	startLabel?: string;
	course?: string;
	location?: string;
	registrationStatus?: string;
}

export interface CompetitionListLeague extends CompetitionListItemBase {
	itemType: "league";
	startAt?: string;
	endAt?: string;
	course?: string;
	location?: string;
}

export type CompetitionListItem = CompetitionListEvent | CompetitionListLeague;

export interface CompetitionListPage {
	competitions: CompetitionListItem[];
	pagination: MetrixPagination;
}

export interface CompetitionMapItem {
	id: string;
	name: string;
	latitude: number;
	longitude: number;
	date: string;
	time: string;
	type: string;
	course: string;
	comment?: string;
	url: string;
}

export interface CompetitionParent {
	id?: string;
	name: string;
}

export interface CompetitionSeriesItem {
	id: string;
	name: string;
	dateLabel?: string;
	startAt?: string;
	active: boolean;
	depth: number;
}

export interface CompetitionCourseRef {
	id?: string;
	name: string;
}

export interface CompetitionBreadcrumb {
	label: string;
	competitionId?: string;
}

export interface CompetitionTab {
	label: string;
	view?: string;
	active: boolean;
}

export interface CompetitionAction {
	type: "register" | "follow" | "share";
	label: string;
	href?: string;
}

export interface ApiCompetitionSummary {
	id: string;
	parentId?: string;
	name: string;
	pdgaType?: string;
	tourDateStart?: string;
	tourDateEnd?: string;
	date?: string;
	time?: string;
	comment?: string;
	courseName?: string;
	courseId?: string;
	recordType?: string;
	playersCount?: number;
	visibility?: string;
	registrationStartDate?: string;
	registrationStartTime?: string;
	registrationEndDate?: string;
	registrationEndTime?: string;
	registrationTimezone?: string;
	raw: Record<string, unknown>;
}

export interface ApiTrack {
	number: string;
	numberAlt?: string;
	par?: number;
	raw: Record<string, unknown>;
}

export interface ApiPlayerHoleResult {
	result?: string;
	diff?: number;
	bue?: string;
	grh?: string;
	ocp?: string;
	icp?: string;
	ibp?: string;
	penalties?: string;
	raw: Record<string, unknown>;
}

export interface ApiPlayerResult {
	userId?: string;
	scorecardId?: string;
	name: string;
	className?: string;
	countryCode?: string;
	group?: string;
	playerResults: ApiPlayerHoleResult[];
	penalty?: string;
	sum?: number;
	diff?: number;
	dnf?: boolean;
	bueTotal?: string;
	grhTotal?: string;
	ocpTotal?: string;
	icpTotal?: string;
	ibpTotal?: string;
	penaltiesTotal?: string;
	previousRoundsSum?: number;
	previousRoundsDiff?: number;
	place?: number;
	orderNumber?: number;
	raw: Record<string, unknown>;
}

export interface ApiCompetitionResult {
	id: string;
	name: string;
	type?: string;
	date?: string;
	time?: string;
	comment?: string;
	courseName?: string;
	courseId?: string;
	metrixMode?: string;
	weeklyHc?: unknown;
	tracks: ApiTrack[];
	results: ApiPlayerResult[];
	subCompetitions: ApiCompetitionSummary[];
	raw: Record<string, unknown>;
}

export interface ApiCourse {
	id: string;
	parentId?: string;
	name: string;
	fullName?: string;
	type?: string;
	countryCode?: string;
	area?: string;
	city?: string;
	location?: string;
	latitude?: number;
	longitude?: number;
	endDate?: string;
	ratingValue1?: number;
	ratingResult1?: number;
	ratingValue2?: number;
	ratingResult2?: number;
	raw: Record<string, unknown>;
}

export interface ApiBasket {
	number: string;
	numberAlt?: string;
	par?: number;
	length?: number;
	unit?: string;
	teeLat?: number;
	teeLng?: number;
	basketLat?: number;
	basketLng?: number;
	raw: Record<string, unknown>;
}

export interface ApiCourseDetails {
	course: ApiCourse;
	baskets: ApiBasket[];
}

export interface ApiCompetitionRef {
	id: string;
	name: string;
	subCompetitions: ApiCompetitionRef[];
}

export interface ApiWordpressGroup {
	number: number;
	time?: string;
}

export interface ApiWordpressFilters {
	players: string[];
	playersCount?: number;
	classes: string[];
	classesCount?: number;
	groups: ApiWordpressGroup[];
	groupsCount?: number;
	competition?: ApiCompetitionRef;
}

export interface ApiCompetitionGroup {
	number: string;
	players: string[];
}

export interface ApiGroupsHtml {
	html: string;
	groups: ApiCompetitionGroup[];
}

export interface ApiBagtagPlayer {
	number?: number;
	name: string;
	rating?: number;
	lastNumber?: number;
	raw: Record<string, unknown>;
}

export interface ApiPlayerStatCompetition {
	id: string;
	parentId?: string;
	name: string;
	type?: string;
	date?: string;
	time?: string;
	courseName?: string;
	sumResult?: number;
	sumPar?: number;
	raw: Record<string, unknown>;
}

export interface ApiPlayer {
	id?: number;
	name?: string;
	firstName?: string;
	lastName?: string;
	nickname?: string;
	gender?: string;
	rating?: number;
	quickRating?: number;
	ratingCalculatedOn?: string;
	raw: Record<string, unknown>;
}

export interface ApiClub {
	id: string;
	name: string;
	officialName?: string;
	state?: string;
	county?: string;
	city?: string;
	address?: string;
	website?: string;
	associationId?: string;
	raw: Record<string, unknown>;
}

export type HeadToHeadRow = Array<string | number>;

export interface CourseRating {
	series: Array<Array<[number, number]>>;
}

export interface CompetitionInfo {
	html: string;
	text: string;
	images: string[];
}

export interface CompetitionComment {
	id?: string;
	author: string;
	avatarUrl?: string;
	date?: string;
	text: string;
}

export interface CompetitionAdminPlayer {
	scorecardId: string;
	name: string;
	country?: string;
	gender?: string;
	rating?: number;
	class?: string;
	group?: string;
	dnf?: boolean;
	pdga?: string;
	penalty?: number;
	canMark?: boolean;
	club?: string;
	pdgaRating?: number;
}

export interface CompetitionAdminRegistration {
	scorecardId: string;
	name: string;
	email?: string;
	club?: string;
	birthyear?: number;
	phone?: string;
	paid?: boolean;
	wildcard?: boolean;
	confirmed?: boolean;
	waitingListEnd?: boolean;
	comment?: string;
	food?: string;
	waitingList?: string | number;
	edglStatus?: string;
	checkin?: boolean;
	previousCheckin?: string | number;
}

export interface CompetitionAdminGroup {
	scorecardId: string;
	name: string;
	gender?: string;
	class?: string;
	previousResult?: number;
	group?: string;
	groupFix?: boolean;
	checkin?: boolean;
	previousCheckin?: string | number;
	canMark?: boolean;
	order?: number;
	paid?: boolean;
}

export interface CompetitionAdminResult {
	scorecardId: string;
	name: string;
	class?: string;
	roundResult?: number;
	totalResult?: number;
	penalty?: number;
	dnf?: boolean;
	dns?: boolean;
	suddenDeath?: string | number;
	notes?: string;
	position?: number;
	dnf2?: string | number;
}

export interface CompetitionAdminPlayers {
	general: CompetitionAdminPlayer[];
	registration: CompetitionAdminRegistration[];
	groups: CompetitionAdminGroup[];
	results: CompetitionAdminResult[];
	columns?: Record<string, string | number | null>;
}

export interface CompetitionLogEntry {
	action: string;
	content: string;
	createdAt?: string;
	createdBy: string;
}

export interface CompetitionLogFilters {
	sortName?: string;
	sortOrder?: "asc" | "desc";
	type?: string;
	content?: string;
}

export interface CompetitionDetail {
	id: string;
	name: string;
	parent?: CompetitionParent;
	series: CompetitionSeriesItem[];
	startLabel?: string;
	startAt?: string;
	course?: CompetitionCourseRef;
	location?: string;
	coverImageUrl?: string;
	breadcrumbs: CompetitionBreadcrumb[];
	tabs: CompetitionTab[];
	actions: CompetitionAction[];
	comment?: string;
	signedIn: boolean;
}

export interface CompetitionPlayerResult {
	position: string;
	name: string;
	playerId?: string;
	initialToPar?: string;
	playedHoles?: string;
	scores: string[];
	totalToPar?: string;
	total?: string;
	rowId?: string;
}

export interface CompetitionDivisionResult {
	name: string;
	playerCount?: number;
	players: CompetitionPlayerResult[];
}

export interface CompetitionResults {
	par: string[];
	totalPar?: string;
	divisions: CompetitionDivisionResult[];
}

export interface CompetitionRegistrationConditions {
	registrationStart?: string;
	registrationEnd?: string;
	registrationStartLabel?: string;
	registrationEndLabel?: string;
	registeredPlayers?: number;
	divisions: {
		code?: string;
		name: string;
		conditions?: string;
	}[];
}

export interface CompetitionRegisteredPlayer {
	position: string;
	name: string;
	playerId?: string;
	registeredAt?: string;
	registeredAtLabel?: string;
}

export interface CompetitionRegistrationDivision {
	name: string;
	playerCount?: number;
	players: CompetitionRegisteredPlayer[];
}

export interface CompetitionRegistrationList {
	columns: string[];
	rows: string[][];
}

export interface CompetitionRegistration {
	conditions: CompetitionRegistrationConditions;
	divisions: CompetitionRegistrationDivision[];
}

export interface CompetitionStatRow {
	position?: string;
	name?: string;
	playerId?: string;
	values: string[];
}

export interface CompetitionStats {
	view: string;
	columns: string[];
	rows: CompetitionStatRow[];
}

export interface CourseSearchFilters {
	name?: string;
	countryCode?: string;
	state?: string;
	area?: string;
	city?: string;
	map?: string;
	status?: string;
	my?: boolean;
	lat?: string;
	lng?: string;
	year?: string;
	month?: string;
	from?: number;
	to?: number;
}

export interface CourseListItem {
	id: string;
	name: string;
	validUntil?: string;
	country?: string;
	city?: string;
	area?: string;
	location?: string;
	baskets?: number;
	par?: number;
	length?: string;
	parRating?: number;
	url: string;
}

export interface CourseMapItem {
	id: string;
	name: string;
	latitude: number;
	longitude: number;
	baskets?: number;
	url: string;
}

export interface CourseListPage {
	courses: CourseListItem[];
	markers: CourseMapItem[];
	pagination: MetrixPagination;
}

export interface CourseLayout {
	id: string;
	label: string;
	active: boolean;
}

export interface CourseHole {
	hole: number;
	teePar?: number;
	average?: number;
	birdieOrBetterPercent?: number;
	parPercent?: number;
	bogeyOrWorsePercent?: number;
	eagleOrBetterPercent?: number;
	birdiePercent?: number;
	parSharePercent?: number;
	bogeyPercent?: number;
	doubleBogeyPercent?: number;
	tripleBogeyPercent?: number;
	raw: Record<string, number | string>;
}

export interface CourseRoundPoint {
	timestamp: number;
	unique: number;
	training: number;
	competition: number;
}

export interface CourseDetail {
	id: string;
	name: string;
	layoutId: string;
	layouts: CourseLayout[];
	location?: string;
	country?: string;
	city?: string;
	baskets?: number;
	par?: number;
	length?: string;
	parRating?: number;
	weather?: string;
	activePlayers?: {
		count: number;
		percentOfUsual?: number;
		label: string;
	};
	holes: CourseHole[];
	rounds: CourseRoundPoint[];
	heatmap?: [number, number, number][];
}

export interface ClubSearchFilters {
	name?: string;
	countryCode?: string;
	association?: string;
	my?: boolean;
	from?: number;
	to?: number;
}

export interface ClubRatingFilters {
	name?: string;
	countryCode?: string;
}

export interface ClubListItem {
	id: string;
	name: string;
	subtitle?: string;
	logoUrl?: string;
	location?: string;
	country?: string;
	city?: string;
	memberCount?: number;
	association?: string;
	url: string;
}

export interface ClubListPage {
	clubs: ClubListItem[];
	pagination: MetrixPagination;
}

export interface ClubMember {
	id: string;
	name: string;
	photoUrl?: string;
	rating?: number;
	pdgaNumber?: string;
	associationStatus?: string;
	metadata: string[];
}

export interface ClubDetail {
	id: string;
	name: string;
	location?: string;
	country?: string;
	city?: string;
	memberCount?: number;
	association?: string;
	members: ClubMember[];
	pagination: MetrixPagination;
}

export interface PlayerProfileStat {
	label: string;
	value: string;
	href?: string;
}

export interface PlayerProfileStatGroup {
	label: string;
	items: PlayerProfileStat[];
}

export interface PlayerRatingHistoryEntry {
	position?: number;
	competitionId?: string;
	competitionName: string;
	date?: string;
	courseId?: string;
	courseName?: string;
	playerCount?: number;
	result?: number;
	courseRating?: number;
	diff?: number;
	calculatedRating?: number;
}

export interface PlayerProfile {
	id: string;
	name: string;
	rating?: number;
	country?: string;
	countryCode?: string;
	gender?: string;
	pdgaNumber?: string;
	ranks: {
		overall?: number;
		overallMale?: number;
		country?: number;
		countryMale?: number;
	};
	clubs: {
		id?: string;
		name: string;
		value: string;
	}[];
	associationStatus?: string;
	statGroups: PlayerProfileStatGroup[];
	ratingHistory: PlayerRatingHistoryEntry[];
	averageCourseRating?: number;
	averageRating?: number;
}

export interface PlayerRatingPoint {
	timestamp: number;
	value: number;
	label: string;
}

export interface PlayerRatingHistory {
	quickRating: PlayerRatingPoint[];
	metrixRating: PlayerRatingPoint[];
	courseRating: PlayerRatingPoint[];
}

export interface PlayerCourseScore {
	date: string;
	score: number;
}

export interface PlayerActivity {
	year: string;
	months: {
		month: string;
		count: number;
	}[];
}

export interface PlayerAccuracy {
	window: string;
	better: number;
	birdie: number;
	par: number;
	bogey: number;
	worse: number;
	outOfBounds: number;
}

export interface CourseMapTrack {
	name: string;
	nameAlt?: string;
	par?: number;
	length?: number;
	tee?: string;
	basket?: string;
	line: string[];
	lineSmooth: string[];
	label?: string;
	raw: Record<string, unknown>;
}

export interface CourseMap {
	name: string;
	centerCoordinates?: string;
	userId?: string;
	hasMap: boolean;
	tracks: CourseMapTrack[];
	raw: Record<string, unknown>;
}

export interface ThrowsViewerCompetition {
	id: string;
	parentId?: string;
	countryCode?: string;
	name: string;
	fullName?: string;
	courseId?: string;
	courseName?: string;
	locationX?: string;
	locationY?: string;
	useGroups?: boolean;
	useClasses?: boolean;
	date?: string;
	time?: string;
	raw: Record<string, unknown>;
}

export interface ThrowsViewerScorecard {
	id: string;
	name: string;
	userId?: string;
	status?: string;
	groupName?: string;
	groupOrder?: string;
	image?: string;
	results: unknown;
	raw: Record<string, unknown>;
}

export interface ThrowsViewer {
	competition?: ThrowsViewerCompetition;
	course?: CourseMap;
	scorecards: ThrowsViewerScorecard[];
	topRatedMapUsers?: unknown;
	prevRoundsResults?: unknown;
	raw: Record<string, unknown>;
}

export interface CourseHeatmapFeature {
	name: string;
	rounds: number;
	longitude: number;
	latitude: number;
}

export interface CourseHeatmap {
	type: string;
	features: CourseHeatmapFeature[];
}

export interface CourseOption {
	value: string;
	label: string;
}

export interface CourseUsageFilters {
	countryCode?: string;
	timeSpan?: string;
	orderBy?: string;
}

export interface CourseUsageItem {
	position: string;
	courseId?: string;
	name: string;
	players?: number;
	events?: number;
	rounds?: number;
}

export interface CourseUsagePage {
	courses: CourseUsageItem[];
}

export interface CourseRoundsStatsFilters {
	countryCode?: string;
	area?: string;
	year?: string | number;
	month?: string | number;
}

export interface CourseRoundsStat {
	country?: string;
	area?: string;
	course: string;
	rounds: number;
}

export interface CourseRoundsStatsPage {
	rows: CourseRoundsStat[];
	total?: number;
}

export interface CourseDifficultyFilters {
	countryCode?: string;
}

export interface CourseDifficultyItem {
	position: string;
	courseId?: string;
	name: string;
	parRating?: number;
}

export interface CourseDifficultyPage {
	courses: CourseDifficultyItem[];
}

export interface BagtagFilters {
	name?: string;
	countryCode?: string;
}

export interface BagtagListItem {
	id: string;
	name: string;
	logoUrl?: string;
	location?: string;
	country?: string;
	club?: string;
	tagCount?: number;
	url: string;
}

export interface BagtagListPage {
	bagtags: BagtagListItem[];
}

export interface BagtagOwner {
	rank?: number;
	name: string;
	playerId?: string;
}

export interface BagtagDetail {
	id: string;
	name: string;
	logoUrl?: string;
	owners: BagtagOwner[];
}

export interface BagtagNumberHistoryEntry {
	date?: string;
	playerName: string;
}

export interface BagtagPlayerHistoryEntry {
	date?: string;
	number?: number;
}

export interface BagtagHistory {
	numberHistory: BagtagNumberHistoryEntry[];
	playerHistory: BagtagPlayerHistoryEntry[];
}

export interface PlayerSearchItem {
	id: string;
	name: string;
	nickname?: string;
	rating?: number;
	url: string;
}

export interface PlayerSearchPage {
	players: PlayerSearchItem[];
}

export interface PlayerRankingFilters {
	value?: string;
	countryCode?: string;
	gender?: string;
	age?: string;
	clubId?: string;
	from?: number;
	to?: number;
}

export interface PlayerRankingItem {
	position: string;
	playerId?: string;
	name: string;
	metrixRating?: number;
	quickRating?: number;
}

export interface PlayerRankingPage {
	rankings: PlayerRankingItem[];
	pagination: MetrixPagination;
}

export interface GlobalSearchItem {
	label: string;
	url: string;
	id?: string;
	meta: string[];
}

export interface GlobalSearchGroup {
	title: string;
	items: GlobalSearchItem[];
}

export interface GlobalSearchResult {
	query: string;
	groups: GlobalSearchGroup[];
}

export interface Association {
	id?: string;
	name: string;
	url?: string;
}

export interface ClubStatistic {
	position: string;
	clubId?: string;
	name: string;
	members?: number;
	men?: number;
	women?: number;
	eventsOrganized?: number;
	roundsPerMember?: number;
	quickRating?: number;
	averageRating?: number;
}

export interface ClubStatisticsPage {
	clubs: ClubStatistic[];
}

export interface ClubActivityItem {
	playerId?: string;
	playerName: string;
	eventId?: string;
	eventName: string;
	date?: string;
	course?: string;
}

export interface ClubEvent {
	date?: string;
	eventId?: string;
	eventName: string;
	type?: string;
	registrationStatus?: string;
	registrants?: number;
	players?: number;
	bestResult?: string;
}

export interface ClubEventsPage {
	upcoming: ClubEvent[];
	past: ClubEvent[];
}

export interface CompetitionScorecardOptions {
	view?: string;
	dateTime?: string | number;
	player?: string | number;
	classId?: string | number;
	pool?: string;
}

export interface CompetitionShareImage {
	url: string;
}

export interface WriteResult {
	url: string;
	text: string;
}

export interface AccountProfile {
	name?: string;
	firstName?: string;
	lastName?: string;
	nickname?: string;
	email?: string;
	gender?: string;
	birthyear?: string;
	countryCode?: string;
	area?: string;
	city?: string;
	languageCode?: string;
	unit?: string;
	dateFormat?: string;
	pdga?: string;
	defaultClubId?: string;
}

export interface ProfileUpdate {
	firstname?: string;
	lastname?: string;
	name?: string;
	nickname?: string;
	gender?: string;
	birthyear?: string;
	countryCode?: string;
	area?: string;
	city?: string;
	languageCode?: string;
	unit?: "m" | "f";
	dateFormat?: string;
	pdga?: string;
	defaultClubId?: string;
}

export interface CompetitionCreateOptions {
	courseId: string;
	name?: string;
	date?: string;
	time?: string;
	startDate?: string;
	endDate?: string;
	comment?: string;
	gameMode?: "r" | "d";
	accessLevel?: "0" | "1" | "2";
	payment?: boolean;
	continueEditing?: boolean;
}

export interface CompetitionCreateResult {
	id: string;
	url: string;
	text: string;
}

export interface CompetitionRegistrationOption {
	id: string;
	label: string;
}

export interface CompetitionRegistrationOptions {
	allowRegistration: boolean;
	classId?: string;
	classes: CompetitionRegistrationOption[];
	error?: string;
}

export interface CompetitionRegisterOptions {
	classId?: string;
	follow?: boolean;
}

export interface PdgaLookup {
	rating?: number;
	membershipStatus?: string;
	officialStatus?: string;
	officialExpirationDate?: string | null;
}

export interface CompetitionUpdate {
	name?: string;
	comment?: string;
	date?: string;
	time?: string;
	startDate?: string;
	endDate?: string;
	accessLevel?: string;
	gameMode?: string;
	useGroups?: boolean;
	metrix?: string;
	closed?: boolean;
	countryCode?: string;
	rating?: boolean;
}
