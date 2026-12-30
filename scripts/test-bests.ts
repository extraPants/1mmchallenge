import {
	bestDay,
	bestMonth,
	bestWeek,
	compareBest,
	memberBests,
	sumByDate
} from '../src/lib/bests.ts';

function assert(condition: unknown, message: string): void {
	if (!condition) throw new Error(message);
}

const meters = [
	{ entry_date: '2026-01-02', amount: 4000 },
	{ entry_date: '2026-01-02', amount: 1500 },
	{ entry_date: '2026-01-08', amount: 3000 },
	{ entry_date: '2026-02-01', amount: 8000 }
];

assert(sumByDate(meters).find((row) => row.entry_date === '2026-01-02')?.amount === 5500, 'same-day meters sum');
assert(bestDay(meters)?.value === 8000, 'best day uses the highest daily total');
assert(bestDay(meters)?.label === '2/1/2026', 'best day label');
assert(bestWeek(meters)?.value === 8000, 'best week total');
assert(bestMonth(meters)?.value === 8500, 'best month sums January');
assert(bestMonth(meters)?.label === 'Jan', 'best month label');

const pullups = [
	{ entry_date: '2026-03-01', amount: 20 },
	{ entry_date: '2026-03-02', amount: 15 }
];
const pushups = [
	{ entry_date: '2026-03-01', amount: 40 },
	{ entry_date: '2026-03-03', amount: 10 }
];
const aggregate = sumByDate([...pullups, ...pushups]);
assert(aggregate.find((row) => row.entry_date === '2026-03-01')?.amount === 60, 'aggregate bodyweight sums activities on the same day');
assert(bestDay(aggregate)?.value === 60, 'aggregate best day');
assert(bestMonth(aggregate)?.value === 85, 'aggregate best month');

const members = [
	memberBests('a', 'Alex', meters),
	memberBests('b', 'Blair', [{ entry_date: '2026-01-03', amount: 9000 }]),
	memberBests('c', 'Casey', [])
];
const dayCompare = compareBest('a', members, 'day');
assert(dayCompare.rank === 2, 'rank is 1 plus members with a strictly better best day');
assert(dayCompare.groupSize === 3, 'group size includes members with no entries');
assert(dayCompare.leaderName === 'Blair', 'group leader name');
assert(dayCompare.leaderValue === 9000, 'group leader value');
assert(Math.round(dayCompare.groupAvg) === Math.round((8000 + 9000 + 0) / 3), 'group average includes zero-entry members');
assert(dayCompare.barPercent === (8000 / 9000) * 100, 'bar scales against group #1');

const tieMembers = [
	memberBests('a', 'Alex', [{ entry_date: '2026-04-01', amount: 5000 }]),
	memberBests('b', 'Blair', [{ entry_date: '2026-04-02', amount: 5000 }])
];
assert(compareBest('a', tieMembers, 'day').rank === 1, 'ties for first share rank 1');
assert(compareBest('b', tieMembers, 'day').rank === 1, 'tied partner also ranks 1');

const solo = [memberBests('a', 'Alex', meters)];
const soloCompare = compareBest('a', solo, 'month');
assert(soloCompare.rank === 1 && soloCompare.groupSize === 1, 'single-member group ranks 1 of 1');
assert(soloCompare.leaderName === 'Alex', 'single-member leader is the athlete');

const empty = compareBest('c', members, 'week');
assert(empty.value === 0 && empty.label === '—', 'zero-entry athlete has an empty best');
assert(empty.rank === 3, 'zero-entry athlete ranks after members with activity');

console.log('best comparison tests passed');
