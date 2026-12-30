import { addIsoDays, GOAL_METERS } from './goal';
import { daysInYear } from './bodyweight';

export type AmountEntry = {
	entry_date: string;
	amount: number;
};

export type PaceUnit = 'm' | 'reps';

export type PaceWindowResult = {
	dailyPace: number | null;
	estimatedCompletion: string | null;
	status: 'completed' | 'no_activity' | 'projected' | 'final';
	display: string;
};

export type PacingResult = {
	total: number;
	target: number;
	unit: PaceUnit;
	year: number;
	elapsedDays: number;
	daysInYear: number;
	proRatedTarget: number;
	aheadBehind: number;
	aheadBehindLabel: string;
	dailyAverage: number | null;
	neededPerDay: number | null;
	remainingDays: number;
	remaining: number;
	remainingLabel: string;
	completedOn: string | null;
	percentage: number;
	barPercent: number;
	windows: {
		year: PaceWindowResult;
		month: PaceWindowResult;
		week: PaceWindowResult;
	};
};

export function dayOfYear(isoDate: string): number {
	const [year, month, day] = isoDate.split('-').map(Number);
	const start = Date.UTC(year, 0, 1);
	const current = Date.UTC(year, month - 1, day);
	return Math.round((current - start) / 86_400_000) + 1;
}

export function formatIsoDate(isoDate: string | null): string {
	if (!isoDate) return '—';
	const [year, month, day] = isoDate.split('-').map(Number);
	return new Date(year, month - 1, day).toLocaleDateString();
}

export function formatAheadBehind(delta: number, unit: PaceUnit): string {
	const rounded = Math.round(delta);
	const abs = Math.abs(rounded).toLocaleString();
	const suffix = unit === 'm' ? 'm' : ' reps';
	if (rounded > 0) return `${abs}${suffix} ahead of pace`;
	if (rounded < 0) return `${abs}${suffix} to catch pace`;
	return 'On pace';
}

export function formatPaceRate(dailyPace: number | null, unit: PaceUnit): string {
	if (dailyPace == null || dailyPace <= 0) return '—';
	return unit === 'm'
		? `${Math.round(dailyPace).toLocaleString()}m/day`
		: `${Math.round(dailyPace).toLocaleString()} reps/day`;
}

export function remainingDaysInYear(year: number, today: string): number {
	const currentYear = Number(today.slice(0, 4));
	if (year < currentYear) return 0;
	if (year > currentYear) return daysInYear(year);
	return Math.max(1, daysInYear(year) - dayOfYear(today) + 1);
}

export function neededPerDay(remaining: number, remainingDays: number): number | null {
	if (remaining <= 0) return 0;
	if (remainingDays <= 0) return null;
	return remaining / remainingDays;
}

export function formatNeededPerDay(value: number | null, unit: PaceUnit): string {
	if (value == null) return '—';
	if (value <= 0) return 'Done';
	return formatPaceRate(value, unit);
}

export function formatRemainingToGoal(total: number, target: number, unit: PaceUnit): string {
	const remaining = Math.max(0, Math.round(target - total));
	if (remaining <= 0) return 'Goal reached';
	if (unit === 'm' && target === GOAL_METERS) {
		return `${remaining.toLocaleString()}m to 1M`;
	}
	return unit === 'm' ? `${remaining.toLocaleString()}m left` : `${remaining.toLocaleString()} reps left`;
}

export function formatEstimateDate(window: PaceWindowResult): string {
	if (window.status === 'completed' && window.estimatedCompletion) {
		return `Completed ${formatIsoDate(window.estimatedCompletion)}`;
	}
	if (window.status === 'projected' && window.estimatedCompletion) {
		return formatIsoDate(window.estimatedCompletion);
	}
	if (window.status === 'no_activity') return 'No recent activity';
	return '—';
}

export function goalReachedOnAmount(entries: AmountEntry[], target: number): string | null {
	let total = 0;
	for (const entry of entries) {
		total += entry.amount;
		if (total >= target) return entry.entry_date;
	}
	return null;
}

function windowTotal(entries: AmountEntry[], start: string, end: string): number {
	return entries
		.filter((entry) => entry.entry_date >= start && entry.entry_date <= end)
		.reduce((sum, entry) => sum + entry.amount, 0);
}

function estimateFromPace(total: number, target: number, dailyPace: number, today: string): string | null {
	if (dailyPace <= 0 || total >= target) return null;
	return addIsoDays(today, Math.ceil((target - total) / dailyPace));
}

function completedWindow(completedOn: string): PaceWindowResult {
	return {
		dailyPace: null,
		estimatedCompletion: completedOn,
		status: 'completed',
		display: `Completed ${formatIsoDate(completedOn)}`
	};
}

function noActivityWindow(): PaceWindowResult {
	return {
		dailyPace: null,
		estimatedCompletion: null,
		status: 'no_activity',
		display: 'No recent activity'
	};
}

function projectedWindow(dailyPace: number, estimatedCompletion: string | null, unit: PaceUnit): PaceWindowResult {
	const paceLabel = formatPaceRate(dailyPace, unit);
	return {
		dailyPace,
		estimatedCompletion,
		status: 'projected',
		display: estimatedCompletion ? `${formatIsoDate(estimatedCompletion)} · ${paceLabel}` : paceLabel
	};
}

function finalWindow(): PaceWindowResult {
	return {
		dailyPace: null,
		estimatedCompletion: null,
		status: 'final',
		display: '—'
	};
}

export function computePacing(options: {
	entries: AmountEntry[];
	target: number;
	year: number;
	today: string;
	unit: PaceUnit;
}): PacingResult {
	const { entries, target, year, today, unit } = options;
	const currentYear = Number(today.slice(0, 4));
	const yearDays = daysInYear(year);
	const isCurrentYear = year === currentYear;
	const isPastYear = year < currentYear;
	const asOf = isCurrentYear ? today : isPastYear ? `${year}-12-31` : `${year}-01-01`;
	const elapsedDays = isCurrentYear ? dayOfYear(today) : isPastYear ? yearDays : 0;
	const total = entries.reduce((sum, entry) => sum + entry.amount, 0);
	const completedOn = goalReachedOnAmount(entries, target);
	const proRatedTarget =
		elapsedDays <= 0 ? 0 : Math.round((target * elapsedDays) / yearDays);
	const aheadBehind = total - (isPastYear || completedOn ? target : proRatedTarget);
	const percentage = target > 0 ? (total / target) * 100 : 0;

	const yearPace = elapsedDays > 0 ? total / elapsedDays : 0;
	const weekTotal = windowTotal(entries, addIsoDays(asOf, -6), asOf);
	const monthTotal = windowTotal(entries, addIsoDays(asOf, -29), asOf);
	const weekPace = weekTotal / 7;
	const monthPace = monthTotal / 30;

	let yearWindow: PaceWindowResult;
	let monthWindow: PaceWindowResult;
	let weekWindow: PaceWindowResult;

	if (completedOn) {
		yearWindow = completedWindow(completedOn);
		monthWindow = completedWindow(completedOn);
		weekWindow = completedWindow(completedOn);
	} else if (!isCurrentYear) {
		yearWindow = finalWindow();
		monthWindow = finalWindow();
		weekWindow = finalWindow();
	} else {
		yearWindow =
			total <= 0 || yearPace <= 0
				? noActivityWindow()
				: projectedWindow(yearPace, estimateFromPace(total, target, yearPace, today), unit);
		monthWindow =
			monthTotal <= 0
				? noActivityWindow()
				: projectedWindow(monthPace, estimateFromPace(total, target, monthPace, today), unit);
		weekWindow =
			weekTotal <= 0
				? noActivityWindow()
				: projectedWindow(weekPace, estimateFromPace(total, target, weekPace, today), unit);
	}

	const averageDays = completedOn ? dayOfYear(completedOn) : elapsedDays;
	const dailyAverage = averageDays > 0 && total > 0 ? total / averageDays : null;
	const remaining = Math.max(0, target - total);
	const remainingDays = remainingDaysInYear(year, today);
	const needed = completedOn ? 0 : neededPerDay(remaining, remainingDays);
	const remainingLabel = formatRemainingToGoal(total, target, unit);
	const aheadBehindLabel = completedOn
		? `Completed ${formatIsoDate(completedOn)}`
		: isPastYear
			? remainingLabel
			: formatAheadBehind(aheadBehind, unit);

	return {
		total,
		target,
		unit,
		year,
		elapsedDays,
		daysInYear: yearDays,
		proRatedTarget,
		aheadBehind,
		aheadBehindLabel,
		dailyAverage,
		neededPerDay: needed,
		remainingDays,
		remaining,
		remainingLabel,
		completedOn,
		percentage,
		barPercent: Math.min(100, percentage),
		windows: {
			year: yearWindow,
			month: monthWindow,
			week: weekWindow
		}
	};
}

export function meterEntries(
	entries: Array<{ entry_date: string; meters: number }>
): AmountEntry[] {
	return entries.map((entry) => ({ entry_date: entry.entry_date, amount: entry.meters }));
}

export function meterPacing(
	entries: Array<{ entry_date: string; meters: number }>,
	year: number,
	today: string
): PacingResult {
	return computePacing({
		entries: meterEntries(entries),
		target: GOAL_METERS,
		year,
		today,
		unit: 'm'
	});
}
