<script lang="ts">
	import type { PeriodComparisons } from '$lib/dashboard';

	let {
		cohortLabel,
		groupName,
		meterComparisons,
		repComparisons,
		hasBodyweightComparison
	}: {
		cohortLabel: string;
		groupName: string | null;
		meterComparisons: PeriodComparisons;
		repComparisons: PeriodComparisons | null;
		hasBodyweightComparison: boolean;
	} = $props();

	const comparisonRows = $derived([
		{ title: 'Best Day', meters: meterComparisons.day, reps: repComparisons?.day ?? null },
		{ title: 'Best Week', meters: meterComparisons.week, reps: repComparisons?.week ?? null },
		{ title: 'Best Month', meters: meterComparisons.month, reps: repComparisons?.month ?? null }
	]);

	function formatValue(value: number, unit: 'meters' | 'reps'): string {
		return unit === 'meters' ? `${Math.round(value).toLocaleString()}m` : `${Math.round(value).toLocaleString()} reps`;
	}
</script>

<section class="panel">
	<div class="panel-header">
		<h2>Your Bests vs. {cohortLabel}{groupName ? ' Group' : ''}</h2>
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
				{#if hasBodyweightComparison && row.reps}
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

<style>
	.panel {
		background: white;
		border: 2px solid #002868;
		border-radius: 0.55rem;
		padding: 0.75rem 0.8rem;
		margin-bottom: 0.75rem;
	}

	.panel-header,
	.compare-top {
		display: flex;
		justify-content: space-between;
		align-items: baseline;
		gap: 0.6rem;
	}

	h2 {
		font-size: 1rem;
		color: #002868;
		margin: 0;
	}

	.stat-note,
	.compare-meta {
		color: #5b6b88;
		font-size: 0.75rem;
	}

	.compare-bar {
		width: 100%;
		background: #e0e8f5;
		border-radius: 999px;
		overflow: hidden;
		height: 8px;
		margin: 0.4rem 0;
	}

	.compare-bar.sub {
		height: 5px;
	}

	.compare-fill {
		height: 100%;
		background: linear-gradient(90deg, #b22234 0%, #ff4444 100%);
	}

	.compare-fill.reps {
		background: #3d6cb3;
	}

	.compare-sub {
		margin-top: 0.45rem;
		padding-top: 0.4rem;
		border-top: 1px solid #e0e8f5;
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

	.stat-value.sub {
		font-size: 0.8rem;
	}

	.compare-list {
		display: grid;
		gap: 0.55rem;
		margin-top: 0.65rem;
	}

	.compare-card {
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

	:global([data-theme='dark']) .panel,
	:global([data-theme='dark']) .compare-card {
		background: #1e2749;
		border-color: #4a5d8a;
	}

	:global([data-theme='dark']) h2,
	:global([data-theme='dark']) .stat-value,
	:global([data-theme='dark']) .rank-pill {
		color: #e0e8f5;
	}

	:global([data-theme='dark']) .compare-bar {
		background: #2a3a5a;
	}

	:global([data-theme='dark']) .compare-sub {
		border-color: #4a5d8a;
	}
</style>
