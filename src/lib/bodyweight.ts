export const BODYWEIGHT_ACTIVITIES = ['pullups', 'pushups', 'squats', 'burpees'] as const;
export type BodyweightActivity = (typeof BODYWEIGHT_ACTIVITIES)[number];

export const BODYWEIGHT_TIERS = ['starter', 'standard', 'stretch', 'custom'] as const;
export type BodyweightTier = (typeof BODYWEIGHT_TIERS)[number];

export type BodyweightActivityInfo = {
	id: BodyweightActivity;
	label: string;
	annual: Record<Exclude<BodyweightTier, 'custom'>, number>;
};

export const BODYWEIGHT_ACTIVITY_INFO: Record<BodyweightActivity, BodyweightActivityInfo> = {
	pullups: {
		id: 'pullups',
		label: 'Pull-ups',
		annual: { starter: 5000, standard: 10000, stretch: 15000 }
	},
	pushups: {
		id: 'pushups',
		label: 'Push-ups',
		annual: { starter: 5000, standard: 10000, stretch: 15000 }
	},
	squats: {
		id: 'squats',
		label: 'Body squats',
		annual: { starter: 10000, standard: 15000, stretch: 20000 }
	},
	burpees: {
		id: 'burpees',
		label: 'Burpees',
		annual: { starter: 5000, standard: 10000, stretch: 15000 }
	}
};

export function isBodyweightActivity(value: string): value is BodyweightActivity {
	return (BODYWEIGHT_ACTIVITIES as readonly string[]).includes(value);
}

export function isBodyweightTier(value: string): value is BodyweightTier {
	return (BODYWEIGHT_TIERS as readonly string[]).includes(value);
}

export function isLeapYear(year: number): boolean {
	return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function daysInYear(year: number): number {
	return isLeapYear(year) ? 366 : 365;
}

export function annualTargetForTier(
	activity: BodyweightActivity,
	tier: Exclude<BodyweightTier, 'custom'>,
	_year?: number
): number {
	return BODYWEIGHT_ACTIVITY_INFO[activity].annual[tier];
}

export function dailyRepsForAnnualTarget(annualTarget: number, year: number): number {
	if (!Number.isFinite(annualTarget) || annualTarget <= 0) return 0;
	return annualTarget / daysInYear(year);
}

export function approxDailyReps(annualTarget: number, year: number): number {
	return Math.max(0, Math.round(dailyRepsForAnnualTarget(annualTarget, year)));
}

export function formatTierOption(
	activity: BodyweightActivity,
	tier: Exclude<BodyweightTier, 'custom'>,
	year: number
): string {
	const annual = annualTargetForTier(activity, tier, year);
	return `${annual.toLocaleString()}/yr (~${approxDailyReps(annual, year)}/day)`;
}

export function formatCustomDailyPreview(annualTarget: number, year: number): string {
	const daily = dailyRepsForAnnualTarget(annualTarget, year);
	if (daily <= 0) return '';
	return `≈ ${daily.toFixed(1)} reps/day (~${Math.round(daily)}/day for ${year})`;
}

export function activityLabel(activity: BodyweightActivity): string {
	return BODYWEIGHT_ACTIVITY_INFO[activity].label;
}

export function formatReps(value: number): string {
	return `${Math.round(value).toLocaleString()} reps`;
}

export function dailyTargetForGoal(
	goal: { activity: BodyweightActivity; tier: BodyweightTier; annual_target: number },
	year: number
): number {
	if (goal.annual_target > 0) {
		return dailyRepsForAnnualTarget(goal.annual_target, year);
	}
	if (goal.tier === 'custom') return 0;
	return dailyRepsForAnnualTarget(annualTargetForTier(goal.activity, goal.tier, year), year);
}

export function dailyGoalForGoal(
	goal: { activity: BodyweightActivity; tier: BodyweightTier; annual_target: number },
	year: number
): number {
	return Math.max(1, Math.round(dailyTargetForGoal(goal, year)));
}

export const BUNDLE_ACTIVITIES = ['pullups', 'pushups', 'squats'] as const;
export type BundleActivity = (typeof BUNDLE_ACTIVITIES)[number];

export const BUNDLE_SET_REPS: Record<BundleActivity, number> = {
	pullups: 5,
	pushups: 10,
	squats: 15
};

export const MAX_BUNDLE_SETS = 999;

export function canLogBundle(goals: Array<{ activity: string }>): boolean {
	return BUNDLE_ACTIVITIES.every((activity) => goals.some((goal) => goal.activity === activity));
}

export const BUNDLE_RECOMMENDED_SETS = 2400;

export const BUNDLE_RECOMMENDED_TARGETS: Record<BundleActivity, number> = {
	pullups: 12000,
	pushups: 24000,
	squats: 36000
};

export type BundleTargets = Record<BundleActivity, number>;

export function recommendedBundleSetsPerDay(year: number): number {
	return BUNDLE_RECOMMENDED_SETS / daysInYear(year);
}

export function formatBundleCommitmentPreview(
	year: number,
	targets: BundleTargets = BUNDLE_RECOMMENDED_TARGETS
): string {
	const sets = Math.min(
		Math.floor(targets.pullups / BUNDLE_SET_REPS.pullups),
		Math.floor(targets.pushups / BUNDLE_SET_REPS.pushups),
		Math.floor(targets.squats / BUNDLE_SET_REPS.squats)
	);
	const setsPerDay =
		sets === BUNDLE_RECOMMENDED_SETS ? '6.7' : (sets / daysInYear(year)).toFixed(1);
	return `${targets.pullups.toLocaleString()} pull-ups · ${targets.pushups.toLocaleString()} push-ups · ${targets.squats.toLocaleString()} body squats (${sets.toLocaleString()} sets/yr, ~${setsPerDay} sets/day)`;
}

export function isBundleTarget(value: number): boolean {
	return Number.isInteger(value) && value >= 1;
}

export function isBundleSetCount(value: number): boolean {
	return Number.isInteger(value) && value >= 1 && value <= MAX_BUNDLE_SETS;
}

export function bundleRepsForSets(sets: number): Record<BundleActivity, number> {
	return {
		pullups: BUNDLE_SET_REPS.pullups * sets,
		pushups: BUNDLE_SET_REPS.pushups * sets,
		squats: BUNDLE_SET_REPS.squats * sets
	};
}

export function formatBundleBreakdown(sets: number): string {
	const reps = bundleRepsForSets(sets);
	const setWord = sets === 1 ? 'set' : 'sets';
	return `${sets} ${setWord} = ${reps.pullups} pull-ups · ${reps.pushups} push-ups · ${reps.squats} body squats`;
}

export function formatBundleRecentLabel(sets: number): string {
	const reps = bundleRepsForSets(sets);
	const setWord = sets === 1 ? 'set' : 'sets';
	return `${sets} × 5/10/15 ${setWord} · ${reps.pullups} pull-ups, ${reps.pushups} push-ups, ${reps.squats} squats`;
}

export type BundleAwareEntry = {
	id: number;
	activity: BodyweightActivity;
	reps: number;
	bundle_id?: string | null;
	bundle_sets?: number | null;
};

export type GroupedBodyweightRecent<T extends BundleAwareEntry> =
	| { kind: 'single'; entry: T }
	| { kind: 'bundle'; bundleId: string; sets: number; entries: T[]; representative: T };

function inferBundleSets(entries: BundleAwareEntry[]): number {
	const stored = entries.find((entry) => entry.bundle_sets && entry.bundle_sets > 0)?.bundle_sets;
	if (stored) return stored;
	const pullups = entries.find((entry) => entry.activity === 'pullups');
	if (pullups && pullups.reps % BUNDLE_SET_REPS.pullups === 0) {
		return pullups.reps / BUNDLE_SET_REPS.pullups;
	}
	return 1;
}

export function groupBodyweightEntriesForRecent<T extends BundleAwareEntry>(
	entries: T[],
	groupBundles: boolean
): Array<GroupedBodyweightRecent<T>> {
	if (!groupBundles) {
		return entries.map((entry) => ({ kind: 'single', entry }));
	}

	const grouped: Array<GroupedBodyweightRecent<T>> = [];
	const seen = new Set<string>();

	for (const entry of entries) {
		const bundleId = entry.bundle_id?.trim();
		if (!bundleId) {
			grouped.push({ kind: 'single', entry });
			continue;
		}
		if (seen.has(bundleId)) continue;
		seen.add(bundleId);
		const members = entries.filter((candidate) => candidate.bundle_id === bundleId);
		if (members.length < 2) {
			grouped.push({ kind: 'single', entry });
			continue;
		}
		grouped.push({
			kind: 'bundle',
			bundleId,
			sets: inferBundleSets(members),
			entries: members,
			representative: members[0]
		});
	}

	return grouped;
}
