<script lang="ts">
	import type { PageData } from './$types';
	import { formatEasternDateTime } from '$lib/timezone';
	import { goto } from '$app/navigation';
	import PacingSummary from '$lib/components/PacingSummary.svelte';
	import { activityLabel, type BodyweightActivity } from '$lib/bodyweight';

	let { data }: { data: PageData } = $props();

	type UnitMode = 'meters' | 'reps';
	type ChartMode = 'monthly' | 'weekly';
	type RecentFilter = 'all' | 'meters' | BodyweightActivity;

	let chartUnit = $state<UnitMode>('meters');
	let chartMode = $state<ChartMode>('monthly');
	let recentFilter = $state<RecentFilter>('all');
	let showAllEntries = $state(false);
	const PREVIEW_COUNT = 5;

	const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

	function handleYearChange(event: Event) {
		const year = (event.target as HTMLSelectElement).value;
		goto(`/user/${data.user?.id}?year=${year}`);
	}

	function formatDate(isoDate: string): string {
		const [year, month, day] = isoDate.split('-').map(Number);
		return `${month}/${day}/${year}`;
	}

	function displaySport(sport: string): string {
		return sport === 'Run_Walk_int' ? 'Run/Walk' : sport;
	}

	function formatValue(value: number, unit: UnitMode): string {
		return unit === 'meters' ? `${Math.round(value).toLocaleString()}m` : `${Math.round(value).toLocaleString()} reps`;
	}

	function formatCompact(value: number, unit: UnitMode): string {
		if (value <= 0) return '';
		if (unit === 'meters' || value >= 1000) {
			if (value >= 1000) {
				const thousands = value / 1000;
				return `${thousands >= 10 ? Math.round(thousands) : thousands.toFixed(1).replace(/\.0$/, '')}k`;
			}
		}
		return String(Math.round(value));
	}

	function niceChartMax(value: number): number {
		if (value <= 0) return 1;
		const step =
			value >= 100000 ? 50000 : value >= 20000 ? 10000 : value >= 5000 ? 2500 : value >= 1000 ? 500 : value >= 100 ? 50 : 10;
		return Math.ceil(value / step) * step;
	}

	const chartMonthly = $derived(chartUnit === 'reps' ? data.repMonthly : data.meterMonthly);
	const chartWeekly = $derived(chartUnit === 'reps' ? data.repWeekly : data.meterWeekly);
	const chartBars = $derived(
		chartMode === 'monthly'
			? chartMonthly.map((item) => ({ key: String(item.month), label: monthNames[item.month - 1], value: item.value }))
			: chartWeekly.map((item) => ({ key: String(item.week), label: `W${item.week}`, value: item.value }))
	);
	const chartMax = $derived(niceChartMax(Math.max(...chartBars.map((bar) => bar.value), 1)));
	const chartTicks = $derived([chartMax, chartMax / 2, 0]);
	const bestChartValue = $derived(Math.max(...chartBars.map((bar) => bar.value), 0));
	const targetNote = $derived.by(() => {
		if (chartUnit === 'meters') {
			return chartMode === 'monthly'
				? 'Target pace: about 83,333m per month'
				: 'Target pace: about 19,231m per week';
		}
		return 'Bodyweight totals combine every logged activity.';
	});

	const comparisonRows = $derived.by(() => {
		if (!data.meterComparisons) return [];
		return [
			{ title: 'Best Day', meters: data.meterComparisons.day, reps: data.repComparisons?.day ?? null },
			{ title: 'Best Week', meters: data.meterComparisons.week, reps: data.repComparisons?.week ?? null },
			{ title: 'Best Month', meters: data.meterComparisons.month, reps: data.repComparisons?.month ?? null }
		];
	});

	const sportName = $derived(data.user ? displaySport(data.user.sport) : '');
	const activityFilters = $derived.by(() => {
		const seen = new Set<BodyweightActivity>();
		for (const entry of data.bodyweightEntries) seen.add(entry.activity);
		return [...seen];
	});

	const recentItems = $derived.by(() => {
		const meterItems = data.entries.map((entry) => ({
			key: `meters-${entry.id}`,
			filter: 'meters' as RecentFilter,
			label: sportName,
			amount: `${entry.meters.toLocaleString()}m`,
			entry_date: entry.entry_date,
			entry_time: entry.entry_time,
			entry_timestamp: entry.entry_timestamp,
			created_at: entry.created_at
		}));
		const bodyItems = data.bodyweightEntries.map((entry) => ({
			key: `bw-${entry.id}`,
			filter: entry.activity as RecentFilter,
			label: activityLabel(entry.activity),
			amount: `${entry.reps.toLocaleString()} reps`,
			entry_date: entry.entry_date,
			entry_time: entry.entry_time,
			entry_timestamp: entry.entry_timestamp,
			created_at: entry.created_at
		}));
		return [...meterItems, ...bodyItems].sort((a, b) => sortValue(b) - sortValue(a));
	});

	const filteredRecent = $derived(
		recentFilter === 'all' ? recentItems : recentItems.filter((item) => item.filter === recentFilter)
	);
	const visibleRecent = $derived(showAllEntries ? filteredRecent : filteredRecent.slice(0, PREVIEW_COUNT));

	function sortValue(item: { entry_timestamp: string | null; created_at: string; entry_date: string; entry_time: string | null }): number {
		if (item.entry_timestamp) return new Date(item.entry_timestamp).getTime();
		if (item.created_at) return new Date(item.created_at).getTime();
		return new Date(`${item.entry_date}T${item.entry_time || '12:00'}:00`).getTime();
	}

	function displayWhen(item: { entry_timestamp: string | null; entry_date: string; entry_time: string | null }) {
		return item.entry_timestamp
			? formatEasternDateTime(item.entry_timestamp)
			: { date: item.entry_date, time: item.entry_time || '—' };
	}

</script>

<div class="container">
	{#if !data.user || !data.pacing}
		<h1>User Not Found</h1>
		<p>The user you're looking for doesn't exist.</p>
		<a href="/" class="btn btn-secondary">Back to Leaderboard</a>
	{:else}
		<div class="topbar">
			<a href="/" class="back-link">← Leaderboard</a>
			<label class="year-select">
				<span>Year</span>
				<select value={data.selectedYear} onchange={handleYearChange}>
					{#each data.availableYears as year}
						<option value={year} selected={year === data.selectedYear}>{year}</option>
					{/each}
				</select>
			</label>
		</div>

		<section class="hero-card">
			<div class="hero-header">
				<div>
					<h1>{data.user.name}</h1>
					<p class="hero-meta">
						{data.groupName ?? 'Public'} · {sportName} · {data.selectedYear}
					</p>
				</div>
				<div class="hero-percent">{data.pacing.percentage.toFixed(1)}%</div>
			</div>
			<div class="meter-bar" aria-hidden="true">
				<div class="meter-fill" style="width: {data.pacing.barPercent}%"></div>
			</div>
			<div class="hero-stats">
				<div>
					<div class="stat-label">Total</div>
					<div class="stat-value">{Math.round(data.pacing.total).toLocaleString()}m</div>
				</div>
				{#if data.pacing.completedOn}
					<div>
						<div class="stat-label">Daily avg</div>
						<div class="stat-value">{data.paceLabel}</div>
					</div>
					<div>
						<div class="stat-label">Completed</div>
						<div class="stat-value done">{formatDate(data.pacing.completedOn)}</div>
					</div>
				{:else}
					<div>
						<div class="stat-label">Needed/day</div>
						<div class="stat-value">{data.neededLabel}</div>
					</div>
					<div>
						<div class="stat-label">Est. finish</div>
						<div class="stat-value">
							{data.pacing.windows.year.estimatedCompletion
								? formatDate(data.pacing.windows.year.estimatedCompletion)
								: '—'}
						</div>
					</div>
				{/if}
			</div>
			<p class="hero-sub">
				Avg {data.paceLabel}
				{#if !data.pacing.completedOn}
					· 30d {data.pacing.windows.month.estimatedCompletion ? formatDate(data.pacing.windows.month.estimatedCompletion) : '—'}
					· 7d {data.pacing.windows.week.estimatedCompletion ? formatDate(data.pacing.windows.week.estimatedCompletion) : '—'}
				{/if}
			</p>
			{#if data.bodyweightPacing.length > 0}
				<div class="bw-list">
					{#each data.bodyweightPacing as challenge}
						<div class="bw-strip">
							<div class="bw-line">
								<span>{challenge.label} · {challenge.total.toLocaleString()}</span>
								{#if challenge.completedOn}
									<span class="done">Done {formatDate(challenge.completedOn)} ({challenge.dailyAvgShort})</span>
								{:else}
									<span>Need {challenge.neededShort} · Est {challenge.estimate ? formatDate(challenge.estimate) : '—'}</span>
								{/if}
							</div>
							<div class="bw-bar" aria-hidden="true">
								<div class="bw-fill" class:done={Boolean(challenge.completedOn)} style="width: {challenge.barPercent}%"></div>
							</div>
						</div>
					{/each}
				</div>
			{/if}
		</section>

		<details class="full-pacing">
			<summary>Full pacing details</summary>
			<PacingSummary pacing={data.pacing} title={`1M meters (${data.selectedYear} · ${sportName})`} />
			{#each data.bodyweightPacing as item}
				<PacingSummary
					pacing={item.pacing}
					title={`${item.label} (${data.selectedYear} · ${item.tier})`}
				/>
			{/each}
		</details>

		<section class="panel">
			<div class="panel-header">
				<h2>Your Bests vs. {data.cohortLabel}{data.groupName ? ' Group' : ''}</h2>
			</div>
			<div class="compare-list">
				{#each comparisonRows as row}
					<div class="compare-card">
						<div class="compare-top">
							<div>
								<div class="stat-label">{row.title}</div>
								<div class="stat-value">{row.meters.value > 0 ? formatValue(row.meters.value, 'meters') : '—'}</div>
								<div class="stat-note">{row.meters.label}</div>
							</div>
							<div class="rank-pill">#{row.meters.rank} of {row.meters.groupSize}</div>
						</div>
						<div class="compare-bar" aria-hidden="true">
							<div class="compare-fill" style="width: {row.meters.barPercent}%"></div>
						</div>
						<div class="compare-meta">
							<span>Group #1 ({row.meters.leaderName}): {formatValue(row.meters.leaderValue, 'meters')}</span>
							<span>Group avg: {formatValue(row.meters.groupAvg, 'meters')}</span>
						</div>
						{#if data.hasBodyweightComparison && row.reps}
							<div class="compare-sub">
								<div class="compare-top">
									<div>
										<div class="stat-value sub">{row.reps.value > 0 ? formatValue(row.reps.value, 'reps') : '—'}</div>
										<div class="stat-note">{row.reps.label}</div>
									</div>
									<div class="rank-pill">#{row.reps.rank} of {row.reps.groupSize}</div>
								</div>
								<div class="compare-bar sub" aria-hidden="true">
									<div class="compare-fill reps" style="width: {row.reps.barPercent}%"></div>
								</div>
								<div class="compare-meta">
									<span>Group #1 ({row.reps.leaderName}): {formatValue(row.reps.leaderValue, 'reps')}</span>
									<span>Group avg: {formatValue(row.reps.groupAvg, 'reps')}</span>
								</div>
							</div>
						{/if}
					</div>
				{/each}
			</div>
		</section>

		<section class="panel">
			<div class="panel-header">
				<h2>{chartMode === 'monthly' ? 'Monthly' : 'Weekly'} Progress</h2>
				<div class="toggle-stack">
					<div class="toggle" role="tablist" aria-label="Chart range">
						<button type="button" class:active={chartMode === 'monthly'} onclick={() => (chartMode = 'monthly')}>Monthly</button>
						<button type="button" class:active={chartMode === 'weekly'} onclick={() => (chartMode = 'weekly')}>Weekly</button>
					</div>
					{#if data.hasBodyweightComparison}
						<div class="toggle subtle" role="tablist" aria-label="Chart unit">
							<button type="button" class:active={chartUnit === 'meters'} onclick={() => (chartUnit = 'meters')}>Meters</button>
							<button type="button" class:active={chartUnit === 'reps'} onclick={() => (chartUnit = 'reps')}>Reps</button>
						</div>
					{/if}
				</div>
			</div>
			<p class="target-note">{targetNote}</p>
			<div class="chart-shell" class:weekly={chartMode === 'weekly'}>
				<div class="y-axis" aria-hidden="true">
					{#each chartTicks as tick}
						<div class="y-tick">{formatCompact(tick, chartUnit) || '0'}</div>
					{/each}
				</div>
				<div class="chart-plot">
					<div class="gridlines" aria-hidden="true">
						{#each chartTicks as tick}
							<div class="gridline" style="bottom: {(tick / chartMax) * 100}%"></div>
						{/each}
					</div>
					<div class="chart" class:weekly={chartMode === 'weekly'}>
						{#each chartBars as bar}
							<div class="chart-col" title="{bar.label}: {formatValue(bar.value, chartUnit)}">
								<div class="chart-value">{bar.value > 0 ? formatCompact(bar.value, chartUnit) : ''}</div>
								<div
									class="chart-bar"
									class:best={bar.value > 0 && bar.value === bestChartValue}
									style="height: {(bar.value / chartMax) * 100}%"
								></div>
								<div class="chart-label">{chartMode === 'weekly' && Number(bar.key) % 2 === 0 ? '' : bar.label}</div>
							</div>
						{/each}
					</div>
				</div>
			</div>
		</section>

		<section class="panel">
			<h2>Entries for {data.selectedYear}</h2>
			<div class="filter-row">
				<button type="button" class="filter-pill" class:active={recentFilter === 'all'} onclick={() => { recentFilter = 'all'; showAllEntries = false; }}>All</button>
				<button type="button" class="filter-pill" class:active={recentFilter === 'meters'} onclick={() => { recentFilter = 'meters'; showAllEntries = false; }}>{sportName}</button>
				{#each activityFilters as activity}
					<button
						type="button"
						class="filter-pill"
						class:active={recentFilter === activity}
						onclick={() => { recentFilter = activity; showAllEntries = false; }}
					>
						{activityLabel(activity)}
					</button>
				{/each}
			</div>
			{#if visibleRecent.length > 0}
				<div class="entry-list">
					{#each visibleRecent as item}
						{@const when = displayWhen(item)}
						<div class="entry-card">
							<div>
								<div class="entry-date">{formatDate(when.date)}</div>
								<div class="entry-time">{when.time} ET · {item.label}</div>
							</div>
							<div class="entry-amount">{item.amount}</div>
						</div>
					{/each}
				</div>
			{:else}
				<p class="no-entries">No entries yet.</p>
			{/if}
			{#if filteredRecent.length > PREVIEW_COUNT}
				<button type="button" class="show-more" onclick={() => (showAllEntries = !showAllEntries)}>
					{showAllEntries ? 'Show fewer entries' : `Show all ${filteredRecent.length} entries`}
				</button>
			{/if}
		</section>
	{/if}
</div>

<style>
	.container {
		max-width: 760px;
		margin: 0 auto;
		padding: 0.75rem 0.7rem 1.5rem;
	}

	.topbar {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 0.75rem;
		margin-bottom: 0.7rem;
	}

	.back-link {
		color: #002868;
		font-weight: 700;
		text-decoration: none;
	}

	.year-select {
		display: flex;
		align-items: center;
		gap: 0.4rem;
		color: #002868;
		font-weight: 600;
		font-size: 0.85rem;
	}

	.year-select select {
		min-height: 36px;
		border: 1px solid #c5d0e6;
		border-radius: 0.45rem;
		padding: 0.25rem 0.45rem;
		font-size: 16px;
	}

	.hero-card,
	.panel,
	.full-pacing {
		background: white;
		border: 2px solid #002868;
		border-radius: 0.55rem;
		padding: 0.75rem 0.8rem;
		margin-bottom: 0.75rem;
	}

	.hero-header,
	.panel-header,
	.compare-top,
	.entry-card,
	.bw-line {
		display: flex;
		justify-content: space-between;
		align-items: baseline;
		gap: 0.6rem;
	}

	h1 {
		font-size: 1.35rem;
		color: #002868;
		margin: 0;
	}

	h2 {
		font-size: 1rem;
		color: #002868;
		margin: 0;
	}

	.hero-meta,
	.stat-note,
	.entry-time,
	.target-note,
	.compare-meta {
		color: #5b6b88;
		font-size: 0.75rem;
	}

	.hero-percent {
		font-weight: 700;
		color: #B22234;
	}

	.meter-bar,
	.bw-bar,
	.compare-bar {
		width: 100%;
		background: #e0e8f5;
		border-radius: 999px;
		overflow: hidden;
	}

	.meter-bar { height: 6px; margin: 0.45rem 0; }
	.bw-bar { height: 4px; }
	.compare-bar { height: 8px; margin: 0.4rem 0; }
	.compare-bar.sub { height: 5px; }
	.compare-fill.reps { background: #3d6cb3; }
	.compare-sub {
		margin-top: 0.45rem;
		padding-top: 0.4rem;
		border-top: 1px solid #e0e8f5;
	}
	.stat-value.sub { font-size: 0.8rem; }
	.toggle-stack {
		display: flex;
		flex-direction: column;
		align-items: flex-end;
		gap: 0.3rem;
	}
	.toggle.subtle button {
		font-size: 0.72rem;
		padding: 0.2rem 0.55rem;
	}

	.meter-fill,
	.compare-fill {
		height: 100%;
		background: linear-gradient(90deg, #B22234 0%, #ff4444 100%);
	}

	.bw-fill { height: 100%; background: #3d6cb3; }
	.bw-fill.done { background: #1b7a3a; }

	.hero-stats {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: 0.4rem;
	}

	.stat-label {
		font-size: 0.66rem;
		color: #66758f;
	}

	.stat-value {
		font-size: 0.86rem;
		font-weight: 700;
		color: #002868;
	}

	.done { color: #1b7a3a; }

	.hero-sub {
		margin: 0.4rem 0 0;
		font-size: 0.75rem;
		font-weight: 600;
		color: #44557a;
	}

	.bw-list {
		margin-top: 0.55rem;
		padding-top: 0.45rem;
		border-top: 1px solid #e0e8f5;
		display: grid;
		gap: 0.45rem;
	}

	.bw-line {
		font-size: 0.74rem;
		font-weight: 600;
		color: #002868;
		margin-bottom: 0.15rem;
	}

	.full-pacing summary {
		cursor: pointer;
		font-weight: 700;
		color: #002868;
		min-height: 32px;
	}

	.full-pacing :global(.pacing-card) {
		margin-top: 0.6rem;
	}

	.toggle,
	.filter-row {
		display: flex;
		flex-wrap: wrap;
		gap: 0.35rem;
	}

	.toggle button,
	.filter-pill,
	.show-more {
		border: 1px solid #002868;
		background: white;
		color: #002868;
		border-radius: 999px;
		padding: 0.28rem 0.7rem;
		font-weight: 600;
		font-size: 0.78rem;
		cursor: pointer;
	}

	.toggle button.active,
	.filter-pill.active {
		background: #002868;
		color: white;
	}

	.compare-list,
	.entry-list {
		display: grid;
		gap: 0.55rem;
		margin-top: 0.65rem;
	}

	.compare-card,
	.entry-card {
		background: #f8fbff;
		border: 1px solid #e0e8f5;
		border-radius: 0.45rem;
		padding: 0.55rem 0.65rem;
	}

	.rank-pill {
		font-weight: 700;
		color: #002868;
		font-size: 0.8rem;
	}

	.compare-meta {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		gap: 0.35rem;
	}

	.chart-shell {
		display: grid;
		grid-template-columns: 34px 1fr;
		gap: 0.3rem;
		margin-top: 0.55rem;
	}

	.y-axis {
		display: flex;
		flex-direction: column;
		justify-content: space-between;
		height: 168px;
		padding-bottom: 1.15rem;
		font-size: 0.62rem;
		color: #66758f;
		text-align: right;
	}

	.chart-plot {
		position: relative;
		min-width: 0;
	}

	.gridlines {
		position: absolute;
		left: 0;
		right: 0;
		top: 1.05rem;
		bottom: 1.15rem;
		pointer-events: none;
	}

	.gridline {
		position: absolute;
		left: 0;
		right: 0;
		border-top: 1px solid #e0e8f5;
	}

	.chart {
		display: flex;
		align-items: flex-end;
		gap: 0.2rem;
		height: 168px;
		overflow-x: auto;
		padding-top: 1.05rem;
	}

	.chart.weekly { gap: 0.1rem; }

	.chart-col {
		flex: 1;
		min-width: 18px;
		height: 100%;
		display: flex;
		flex-direction: column;
		justify-content: flex-end;
		align-items: center;
	}

	.chart.weekly .chart-col { min-width: 22px; }

	.chart-value {
		font-size: 0.52rem;
		font-weight: 700;
		color: #002868;
		line-height: 1;
		margin-bottom: 0.12rem;
		white-space: nowrap;
	}

	.chart-shell.weekly .y-axis,
	.chart-shell.weekly .chart {
		height: 196px;
	}

	.chart-shell.weekly .gridlines {
		top: 2.3rem;
	}

	.chart.weekly {
		padding-top: 2.3rem;
	}

	.chart.weekly .chart-value {
		writing-mode: vertical-rl;
		transform: rotate(180deg);
		height: 2rem;
		margin-bottom: 0.15rem;
	}

	.chart-bar {
		width: 100%;
		background: #8aa4d4;
		border-radius: 3px 3px 0 0;
		min-height: 2px;
		max-height: calc(100% - 1.3rem);
	}

	.chart-bar.best { background: #B22234; }

	.chart-label {
		font-size: 0.55rem;
		color: #66758f;
		margin-top: 0.18rem;
		min-height: 0.7rem;
	}

	.entry-date,
	.entry-amount {
		font-weight: 700;
		color: #002868;
	}

	.show-more {
		width: 100%;
		margin-top: 0.6rem;
		border-radius: 0.45rem;
	}

	.no-entries {
		text-align: center;
		color: #002868;
		padding: 0.8rem 0;
	}

	.btn-secondary {
		display: inline-block;
		padding: 0.6rem 1rem;
		background: #B22234;
		color: white;
		border-radius: 0.45rem;
		text-decoration: none;
		font-weight: 600;
	}

	:global([data-theme='dark']) .hero-card,
	:global([data-theme='dark']) .panel,
	:global([data-theme='dark']) .full-pacing,
	:global([data-theme='dark']) .compare-card,
	:global([data-theme='dark']) .entry-card {
		background: #1e2749;
		border-color: #4a5d8a;
	}

	:global([data-theme='dark']) h1,
	:global([data-theme='dark']) h2,
	:global([data-theme='dark']) .back-link,
	:global([data-theme='dark']) .stat-value,
	:global([data-theme='dark']) .rank-pill,
	:global([data-theme='dark']) .entry-date,
	:global([data-theme='dark']) .entry-amount,
	:global([data-theme='dark']) .bw-line,
	:global([data-theme='dark']) .full-pacing summary,
	:global([data-theme='dark']) .year-select,
	:global([data-theme='dark']) .no-entries {
		color: #e0e8f5;
	}

	:global([data-theme='dark']) .hero-percent { color: #ff6b6b; }
	:global([data-theme='dark']) .done { color: #7ddea0; }

	:global([data-theme='dark']) .toggle button,
	:global([data-theme='dark']) .filter-pill,
	:global([data-theme='dark']) .show-more,
	:global([data-theme='dark']) .year-select select {
		background: #2a3a5a;
		border-color: #4a5d8a;
		color: #e0e8f5;
	}

	:global([data-theme='dark']) .toggle button.active,
	:global([data-theme='dark']) .filter-pill.active {
		background: #4a6cb3;
	}

	:global([data-theme='dark']) .meter-bar,
	:global([data-theme='dark']) .bw-bar,
	:global([data-theme='dark']) .compare-bar {
		background: #2a3a5a;
	}

	:global([data-theme='dark']) .compare-sub,
	:global([data-theme='dark']) .gridline {
		border-color: #4a5d8a;
	}

	:global([data-theme='dark']) .chart-value,
	:global([data-theme='dark']) .y-axis,
	:global([data-theme='dark']) .chart-label {
		color: #a0b4d0;
	}
</style>
