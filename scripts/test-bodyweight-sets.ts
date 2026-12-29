import {
	annualTargetForTier,
	approxDailyReps,
	formatCustomDailyPreview,
	formatTierOption,
	setSizeForGoal
} from '../src/lib/bodyweight.ts';

function assertEqual(actual: number | string, expected: number | string, label: string) {
	if (actual !== expected) {
		throw new Error(`${label}: expected ${expected}, got ${actual}`);
	}
}

assertEqual(annualTargetForTier('pullups', 'starter', 2026), 5000, 'pull-up starter annual');
assertEqual(approxDailyReps(5000, 2026), 14, '5000/yr is about 14/day in 2026');
assertEqual(approxDailyReps(10000, 2026), 27, '10000/yr is about 27/day in 2026');
assertEqual(approxDailyReps(15000, 2026), 41, '15000/yr is about 41/day in 2026');
assertEqual(approxDailyReps(20000, 2026), 55, '20000/yr is about 55/day in 2026');
assertEqual(approxDailyReps(10000, 2028), 27, '10000/yr stays about 27/day in a leap year');
assertEqual(formatTierOption('pushups', 'standard', 2026), '10,000/yr (~27/day)', 'tier option label');
assertEqual(
	formatCustomDailyPreview(10000, 2026),
	'≈ 27.4 reps/day (~27/day for 2026)',
	'custom daily preview'
);

assertEqual(setSizeForGoal({ activity: 'burpees', tier: 'starter', annual_target: 5000 }, 2026), 5, 'burpees starter set');
assertEqual(setSizeForGoal({ activity: 'burpees', tier: 'standard', annual_target: 10000 }, 2026), 9, 'burpees standard set');
assertEqual(setSizeForGoal({ activity: 'burpees', tier: 'stretch', annual_target: 15000 }, 2026), 14, 'burpees stretch set');
assertEqual(setSizeForGoal({ activity: 'squats', tier: 'stretch', annual_target: 20000 }, 2026), 18, 'squats stretch set');
assertEqual(setSizeForGoal({ activity: 'pushups', tier: 'custom', annual_target: 3650 }, 2026), 3, 'custom daily/3 set');
assertEqual(setSizeForGoal({ activity: 'burpees', tier: 'starter', annual_target: 3285 }, 2026), 3, 'legacy starter set still uses stored annual target');

console.log('bodyweight set-size checks passed');
