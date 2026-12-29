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

export function setSizeForGoal(
	goal: { activity: BodyweightActivity; tier: BodyweightTier; annual_target: number },
	year: number
): number {
	return Math.max(1, Math.round(dailyTargetForGoal(goal, year) / 3));
}
