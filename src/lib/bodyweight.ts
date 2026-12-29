export const BODYWEIGHT_ACTIVITIES = ['pullups', 'pushups', 'squats', 'burpees'] as const;
export type BodyweightActivity = (typeof BODYWEIGHT_ACTIVITIES)[number];

export const BODYWEIGHT_TIERS = ['starter', 'standard', 'stretch', 'custom'] as const;
export type BodyweightTier = (typeof BODYWEIGHT_TIERS)[number];

export type BodyweightActivityInfo = {
	id: BodyweightActivity;
	label: string;
	daily: Record<Exclude<BodyweightTier, 'custom'>, number>;
};

export const BODYWEIGHT_ACTIVITY_INFO: Record<BodyweightActivity, BodyweightActivityInfo> = {
	pullups: {
		id: 'pullups',
		label: 'Pull-ups',
		daily: { starter: 6, standard: 15, stretch: 21 }
	},
	pushups: {
		id: 'pushups',
		label: 'Push-ups',
		daily: { starter: 15, standard: 30, stretch: 42 }
	},
	squats: {
		id: 'squats',
		label: 'Body squats',
		daily: { starter: 21, standard: 45, stretch: 63 }
	},
	burpees: {
		id: 'burpees',
		label: 'Burpees',
		daily: { starter: 9, standard: 18, stretch: 27 }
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
	year: number
): number {
	return BODYWEIGHT_ACTIVITY_INFO[activity].daily[tier] * daysInYear(year);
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
	if (goal.tier === 'custom') {
		return goal.annual_target / daysInYear(year);
	}
	return BODYWEIGHT_ACTIVITY_INFO[goal.activity].daily[goal.tier];
}

export function setSizeForGoal(
	goal: { activity: BodyweightActivity; tier: BodyweightTier; annual_target: number },
	year: number
): number {
	return Math.max(1, Math.round(dailyTargetForGoal(goal, year) / 3));
}
