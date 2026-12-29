import { setSizeForGoal } from '../src/lib/bodyweight.ts';

function assertEqual(actual: number, expected: number, label: string) {
	if (actual !== expected) {
		throw new Error(`${label}: expected ${expected}, got ${actual}`);
	}
}

assertEqual(setSizeForGoal({ activity: 'burpees', tier: 'starter', annual_target: 3285 }, 2026), 3, 'burpees starter set');
assertEqual(setSizeForGoal({ activity: 'burpees', tier: 'standard', annual_target: 6570 }, 2026), 6, 'burpees standard set');
assertEqual(setSizeForGoal({ activity: 'burpees', tier: 'stretch', annual_target: 9855 }, 2026), 9, 'burpees stretch set');
assertEqual(setSizeForGoal({ activity: 'pushups', tier: 'starter', annual_target: 5475 }, 2026), 5, 'pushups starter set');
assertEqual(setSizeForGoal({ activity: 'pullups', tier: 'standard', annual_target: 5475 }, 2026), 5, 'pullups standard set');
assertEqual(setSizeForGoal({ activity: 'squats', tier: 'stretch', annual_target: 22995 }, 2026), 21, 'squats stretch set');
assertEqual(setSizeForGoal({ activity: 'pushups', tier: 'custom', annual_target: 3650 }, 2026), 3, 'custom daily/3 set');

console.log('bodyweight set-size checks passed');
