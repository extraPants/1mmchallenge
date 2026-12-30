import { annualTargetForTier, daysInYear } from '../src/lib/bodyweight.ts';
import {
	computePacing,
	dayOfYear,
	formatAheadBehind,
	formatNeededPerDay,
	formatPaceRate,
	formatRemainingToGoal,
	meterPacing,
	neededPerDay,
	remainingDaysInYear
} from '../src/lib/pacing.ts';

function assert(condition: unknown, message: string): void {
	if (!condition) {
		throw new Error(message);
	}
}

assert(daysInYear(2026) === 365, '2026 should have 365 days');
assert(daysInYear(2028) === 366, '2028 should have 366 days');
assert(annualTargetForTier('burpees', 'starter', 2026) === 5000, 'burpee starter 2026');
assert(annualTargetForTier('burpees', 'standard', 2026) === 10000, 'burpee standard 2026');
assert(annualTargetForTier('burpees', 'stretch', 2026) === 15000, 'burpee stretch 2026');
assert(annualTargetForTier('pullups', 'starter', 2026) === 5000, 'pull-up starter 2026');
assert(annualTargetForTier('squats', 'stretch', 2026) === 20000, 'squat stretch 2026');
assert(annualTargetForTier('burpees', 'starter', 2028) === 5000, 'burpee starter stays fixed in a leap year');
assert(dayOfYear('2026-01-01') === 1, 'Jan 1 is day 1');
assert(dayOfYear('2026-12-31') === 365, 'Dec 31 2026 is day 365');
assert(dayOfYear('2028-12-31') === 366, 'Dec 31 2028 is day 366');

const today = '2026-04-10';
const elapsed = dayOfYear(today);
const pacing = meterPacing(
	[
		{ entry_date: '2026-01-02', meters: 20000 },
		{ entry_date: '2026-04-09', meters: 15000 }
	],
	2026,
	today
);
const expectedProRated = Math.round((1_000_000 * elapsed) / 365);
assert(pacing.elapsedDays === elapsed, 'elapsed days should match day of year');
assert(pacing.proRatedTarget === expectedProRated, 'pro-rated target should use days in year');
assert(pacing.aheadBehind === 35000 - expectedProRated, 'ahead/behind should compare YTD vs pro-rated');
assert(pacing.windows.year.status === 'projected', 'year pace should project when there is activity');
assert(pacing.windows.week.status === 'projected', 'week pace should project from last 7 days');
assert(formatAheadBehind(420, 'reps') === '420 reps ahead of pace', 'ahead of pace label');
assert(formatAheadBehind(-12500, 'm') === '12,500m to catch pace', 'catch-pace label');
assert(formatPaceRate(2672.4, 'm') === '2,672m/day', 'meter pace rate');
assert(formatPaceRate(32.2, 'reps') === '32 reps/day', 'rep pace rate');
assert(formatRemainingToGoal(970000, 1_000_000, 'm') === '30,000m to 1M', 'remaining to annual meter goal');
assert(formatRemainingToGoal(1800, 2190, 'reps') === '390 reps left', 'remaining to annual rep goal');
assert(pacing.remainingLabel === formatRemainingToGoal(35000, 1_000_000, 'm'), 'pacing remaining label');
assert(pacing.dailyAverage === 35000 / elapsed, 'in-progress daily average uses elapsed days');
assert(remainingDaysInYear(2026, '2026-12-31') === 1, 'Dec 31 has 1 day left');
assert(remainingDaysInYear(2026, '2026-12-30') === 2, 'Dec 30 has 2 days left');
assert(remainingDaysInYear(2026, '2026-04-10') === 365 - elapsed + 1, 'remaining days are inclusive');
assert(neededPerDay(131500, 2) === 65750, 'needed per day with 2 days left');
assert(neededPerDay(0, 10) === 0, 'completed goals need 0 per day');
assert(neededPerDay(1000, 0) == null, 'past years have no needed-per-day rate');
assert(formatNeededPerDay(2924.2, 'm') === '2,924m/day', 'needed per day label');
assert(pacing.neededPerDay === (1_000_000 - 35000) / (365 - elapsed + 1), 'pacing needed per day');

const emptyWindow = computePacing({
	entries: [{ entry_date: '2026-01-02', amount: 100 }],
	target: 2190,
	year: 2026,
	today,
	unit: 'reps'
});
assert(emptyWindow.windows.week.display === 'No recent activity', 'empty week window');
assert(emptyWindow.windows.month.display === 'No recent activity', 'empty month window');

const completed = meterPacing(
	[
		{ entry_date: '2026-02-01', meters: 600000 },
		{ entry_date: '2026-03-01', meters: 400000 }
	],
	2026,
	today
);
assert(completed.completedOn === '2026-03-01', 'completion date');
assert(completed.windows.year.display.startsWith('Completed'), 'completed window');
assert(completed.dailyAverage === 1_000_000 / dayOfYear('2026-03-01'), 'completed daily average uses completion day');
assert(completed.remainingLabel === 'Goal reached', 'completed remaining label');
assert(completed.neededPerDay === 0, 'completed needed per day is 0');

const lateYear = meterPacing([{ entry_date: '2026-12-01', meters: 970000 }], 2026, '2026-12-29');
assert(lateYear.remainingLabel === '30,000m to 1M', 'late-year remaining is distance to 1M');
assert(lateYear.aheadBehindLabel.includes('to catch pace'), 'late-year pace gap is labeled as catch pace');
assert(!lateYear.aheadBehindLabel.includes('to go'), 'late-year pace gap is not labeled as to go');
assert(lateYear.aheadBehindLabel !== lateYear.remainingLabel, 'catch-pace gap is distinct from remaining to 1M');
assert(lateYear.remainingDays === 3, 'Dec 29 has 3 inclusive days left in 2026');
assert(lateYear.neededPerDay === 30000 / 3, 'late-year needed per day uses remaining days');

const past = meterPacing([{ entry_date: '2025-06-01', meters: 1000 }], 2025, today);
assert(past.windows.year.status === 'final', 'past years show final result');
assert(past.neededPerDay == null, 'past incomplete years have no needed-per-day rate');
assert(past.remainingDays === 0, 'past years have 0 remaining days');
assert(past.aheadBehindLabel.includes('to 1M'), 'past year final result uses remaining-to-goal wording');
assert(!past.aheadBehindLabel.includes('-'), 'past year label stays positive');
assert(!pacing.aheadBehindLabel.includes('behind'), 'current pace label stays positive');
assert(!lateYear.aheadBehindLabel.includes('behind'), 'catch-pace label stays positive');

console.log('pacing tests passed');
