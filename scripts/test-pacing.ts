import { annualTargetForTier, daysInYear } from '../src/lib/bodyweight.ts';
import {
	computePacing,
	dayOfYear,
	formatAheadBehind,
	formatPaceRate,
	formatRemainingToGoal,
	meterPacing
} from '../src/lib/pacing.ts';

function assert(condition: unknown, message: string): void {
	if (!condition) {
		throw new Error(message);
	}
}

assert(daysInYear(2026) === 365, '2026 should have 365 days');
assert(daysInYear(2028) === 366, '2028 should have 366 days');
assert(annualTargetForTier('burpees', 'starter', 2026) === 3285, 'burpee starter 2026');
assert(annualTargetForTier('burpees', 'standard', 2026) === 6570, 'burpee standard 2026');
assert(annualTargetForTier('burpees', 'stretch', 2026) === 9855, 'burpee stretch 2026');
assert(annualTargetForTier('pullups', 'starter', 2026) === 2190, 'pull-up starter 2026');
assert(annualTargetForTier('burpees', 'starter', 2028) === 3294, 'burpee starter leap year');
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

const lateYear = meterPacing([{ entry_date: '2026-12-01', meters: 970000 }], 2026, '2026-12-29');
assert(lateYear.remainingLabel === '30,000m to 1M', 'late-year remaining is distance to 1M');
assert(lateYear.aheadBehindLabel.includes('to catch pace'), 'late-year pace gap is labeled as catch pace');
assert(!lateYear.aheadBehindLabel.includes('to go'), 'late-year pace gap is not labeled as to go');
assert(lateYear.aheadBehindLabel !== lateYear.remainingLabel, 'catch-pace gap is distinct from remaining to 1M');

const past = meterPacing([{ entry_date: '2025-06-01', meters: 1000 }], 2025, today);
assert(past.windows.year.status === 'final', 'past years show final result');
assert(past.aheadBehindLabel.includes('to 1M'), 'past year final result uses remaining-to-goal wording');
assert(!past.aheadBehindLabel.includes('-'), 'past year label stays positive');
assert(!pacing.aheadBehindLabel.includes('behind'), 'current pace label stays positive');
assert(!lateYear.aheadBehindLabel.includes('behind'), 'catch-pace label stays positive');

console.log('pacing tests passed');
