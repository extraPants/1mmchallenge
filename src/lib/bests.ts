import { dayOfYear } from './pacing';

export type DatedAmount = {
	entry_date: string;
	amount: number;
};

export type BestPeriod = {
	value: number;
	key: string;
	label: string;
};

export type MemberBest = {
	id: string;
	name: string;
	bestDay: BestPeriod | null;
	bestWeek: BestPeriod | null;
	bestMonth: BestPeriod | null;
};

export type BestComparison = {
	value: number;
	label: string;
	rank: number;
	groupSize: number;
	leaderName: string;
	leaderValue: number;
	groupAvg: number;
	barPercent: number;
};

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function challengeWeek(isoDate: string): number {
	return Math.ceil(dayOfYear(isoDate) / 7);
}

export function monthNumber(isoDate: string): number {
	return Number(isoDate.slice(5, 7));
}

export function formatShortDate(isoDate: string): string {
	const [year, month, day] = isoDate.split('-').map(Number);
	return `${month}/${day}/${year}`;
}

export function sumByDate(entries: DatedAmount[]): DatedAmount[] {
	const totals = new Map<string, number>();
	for (const entry of entries) {
		totals.set(entry.entry_date, (totals.get(entry.entry_date) ?? 0) + entry.amount);
	}
	return [...totals.entries()]
		.map(([entry_date, amount]) => ({ entry_date, amount }))
		.sort((a, b) => a.entry_date.localeCompare(b.entry_date));
}

function bestBy(
	entries: DatedAmount[],
	keyFn: (entryDate: string) => string,
	labelFn: (key: string, sampleDate: string) => string
): BestPeriod | null {
	const totals = new Map<string, { value: number; sampleDate: string }>();
	for (const entry of sumByDate(entries)) {
		const key = keyFn(entry.entry_date);
		const current = totals.get(key);
		if (current) {
			current.value += entry.amount;
		} else {
			totals.set(key, { value: entry.amount, sampleDate: entry.entry_date });
		}
	}

	let best: BestPeriod | null = null;
	for (const [key, item] of totals) {
		if (!best || item.value > best.value || (item.value === best.value && key < best.key)) {
			best = { value: item.value, key, label: labelFn(key, item.sampleDate) };
		}
	}
	return best && best.value > 0 ? best : null;
}

export function bestDay(entries: DatedAmount[]): BestPeriod | null {
	return bestBy(
		entries,
		(date) => date,
		(_key, sampleDate) => formatShortDate(sampleDate)
	);
}

export function bestWeek(entries: DatedAmount[]): BestPeriod | null {
	return bestBy(
		entries,
		(date) => String(challengeWeek(date)).padStart(2, '0'),
		(key) => `W${Number(key)}`
	);
}

export function bestMonth(entries: DatedAmount[]): BestPeriod | null {
	return bestBy(
		entries,
		(date) => String(monthNumber(date)).padStart(2, '0'),
		(key) => MONTH_NAMES[Number(key) - 1] ?? key
	);
}

export function memberBests(id: string, name: string, entries: DatedAmount[]): MemberBest {
	return {
		id,
		name,
		bestDay: bestDay(entries),
		bestWeek: bestWeek(entries),
		bestMonth: bestMonth(entries)
	};
}

function periodValue(member: MemberBest, period: 'day' | 'week' | 'month'): number {
	if (period === 'day') return member.bestDay?.value ?? 0;
	if (period === 'week') return member.bestWeek?.value ?? 0;
	return member.bestMonth?.value ?? 0;
}

function periodLabel(member: MemberBest, period: 'day' | 'week' | 'month'): string {
	if (period === 'day') return member.bestDay?.label ?? '—';
	if (period === 'week') return member.bestWeek?.label ?? '—';
	return member.bestMonth?.label ?? '—';
}

export function compareBest(
	athleteId: string,
	members: MemberBest[],
	period: 'day' | 'week' | 'month'
): BestComparison {
	const groupSize = Math.max(members.length, 1);
	const athlete = members.find((member) => member.id === athleteId);
	const value = athlete ? periodValue(athlete, period) : 0;
	const ranked = [...members].sort((a, b) => {
		const delta = periodValue(b, period) - periodValue(a, period);
		if (delta !== 0) return delta;
		if (a.id === athleteId) return -1;
		if (b.id === athleteId) return 1;
		return a.name.localeCompare(b.name);
	});
	const leader = ranked[0];
	const leaderValue = leader ? periodValue(leader, period) : 0;
	const rank = members.filter((member) => periodValue(member, period) > value).length + 1;
	const groupAvg =
		members.length === 0 ? 0 : members.reduce((sum, member) => sum + periodValue(member, period), 0) / members.length;

	return {
		value,
		label: athlete ? periodLabel(athlete, period) : '—',
		rank,
		groupSize,
		leaderName: leader?.name ?? '—',
		leaderValue,
		groupAvg,
		barPercent: leaderValue > 0 ? Math.min(100, (value / leaderValue) * 100) : 0
	};
}

export function monthlyTotals(entries: DatedAmount[], year: number): Array<{ month: number; value: number }> {
	const months = Array.from({ length: 12 }, (_, i) => ({ month: i + 1, value: 0 }));
	for (const entry of entries) {
		if (Number(entry.entry_date.slice(0, 4)) !== year) continue;
		months[monthNumber(entry.entry_date) - 1].value += entry.amount;
	}
	return months;
}

export function weeklyTotals(entries: DatedAmount[], year: number): Array<{ week: number; value: number }> {
	const weekCount = Math.ceil(dayOfYear(`${year}-12-31`) / 7);
	const weeks = Array.from({ length: weekCount }, (_, i) => ({ week: i + 1, value: 0 }));
	for (const entry of entries) {
		if (Number(entry.entry_date.slice(0, 4)) !== year) continue;
		const week = challengeWeek(entry.entry_date);
		if (weeks[week - 1]) weeks[week - 1].value += entry.amount;
	}
	return weeks;
}
