export const GOAL_METERS = 1_000_000;

export function addIsoDays(isoDate: string, days: number): string {
	const [year, month, day] = isoDate.split('-').map(Number);
	const date = new Date(Date.UTC(year, month - 1, day));
	date.setUTCDate(date.getUTCDate() + days);
	return date.toISOString().slice(0, 10);
}

export function yearPace(totalMeters: number, firstDate: string, lastDate: string): number {
	const first = new Date(firstDate);
	const last = new Date(lastDate);
	const days = Math.max(1, Math.ceil((last.getTime() - first.getTime()) / (1000 * 60 * 60 * 24)) + 1);
	return totalMeters / days;
}

export function estimateCompletion(totalMeters: number, dailyPace: number, today: string): string | null {
	if (dailyPace <= 0 || totalMeters >= GOAL_METERS) return null;
	return addIsoDays(today, Math.ceil((GOAL_METERS - totalMeters) / dailyPace));
}

export function goalReachedOn(entries: Array<{ entry_date: string; meters: number }>): string | null {
	let total = 0;
	for (const entry of entries) {
		total += entry.meters;
		if (total >= GOAL_METERS) return entry.entry_date;
	}
	return null;
}
