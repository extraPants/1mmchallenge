<script lang="ts">
	type UnitMode = 'meters' | 'reps';
	type ChartMode = 'monthly' | 'weekly';

	let {
		meterMonthly,
		meterWeekly,
		repMonthly,
		repWeekly,
		hasBodyweightComparison
	}: {
		meterMonthly: Array<{ month: number; value: number }>;
		meterWeekly: Array<{ week: number; value: number }>;
		repMonthly: Array<{ month: number; value: number }>;
		repWeekly: Array<{ week: number; value: number }>;
		hasBodyweightComparison: boolean;
	} = $props();

	let chartUnit = $state<UnitMode>('meters');
	let chartMode = $state<ChartMode>('monthly');
	const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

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

	const chartMonthly = $derived(chartUnit === 'reps' ? repMonthly : meterMonthly);
	const chartWeekly = $derived(chartUnit === 'reps' ? repWeekly : meterWeekly);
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
			return chartMode === 'monthly' ? 'Target pace: about 83,333m per month' : 'Target pace: about 19,231m per week';
		}
		return 'Bodyweight totals combine every logged activity.';
	});
</script>

<section class="panel">
	<div class="panel-header">
		<h2>{chartMode === 'monthly' ? 'Monthly' : 'Weekly'} Progress</h2>
		<div class="toggle-stack">
			<div class="toggle" role="tablist" aria-label="Chart range">
				<button type="button" class:active={chartMode === 'monthly'} onclick={() => (chartMode = 'monthly')}>Monthly</button>
				<button type="button" class:active={chartMode === 'weekly'} onclick={() => (chartMode = 'weekly')}>Weekly</button>
			</div>
			{#if hasBodyweightComparison}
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

<style>
	.panel {
		background: white;
		border: 2px solid #002868;
		border-radius: 0.55rem;
		padding: 0.75rem 0.8rem;
		margin-bottom: 0.75rem;
	}

	.panel-header {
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

	.target-note {
		color: #5b6b88;
		font-size: 0.75rem;
	}

	.toggle-stack {
		display: flex;
		flex-direction: column;
		align-items: flex-end;
		gap: 0.3rem;
	}

	.toggle {
		display: flex;
		flex-wrap: wrap;
		gap: 0.35rem;
	}

	.toggle button {
		border: 1px solid #002868;
		background: white;
		color: #002868;
		border-radius: 999px;
		padding: 0.28rem 0.7rem;
		font-weight: 600;
		font-size: 0.78rem;
		cursor: pointer;
	}

	.toggle.subtle button {
		font-size: 0.72rem;
		padding: 0.2rem 0.55rem;
	}

	.toggle button.active {
		background: #002868;
		color: white;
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

	.chart.weekly {
		gap: 0.1rem;
	}

	.chart-col {
		flex: 1;
		min-width: 18px;
		height: 100%;
		display: flex;
		flex-direction: column;
		justify-content: flex-end;
		align-items: center;
	}

	.chart.weekly .chart-col {
		min-width: 22px;
	}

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

	.chart-bar.best {
		background: #b22234;
	}

	.chart-label {
		font-size: 0.55rem;
		color: #66758f;
		margin-top: 0.18rem;
		min-height: 0.7rem;
	}

	:global([data-theme='dark']) .panel {
		background: #1e2749;
		border-color: #4a5d8a;
	}

	:global([data-theme='dark']) h2 {
		color: #e0e8f5;
	}

	:global([data-theme='dark']) .toggle button {
		background: #2a3a5a;
		border-color: #4a5d8a;
		color: #e0e8f5;
	}

	:global([data-theme='dark']) .toggle button.active {
		background: #4a6cb3;
	}

	:global([data-theme='dark']) .gridline {
		border-color: #4a5d8a;
	}

	:global([data-theme='dark']) .chart-value,
	:global([data-theme='dark']) .y-axis,
	:global([data-theme='dark']) .chart-label {
		color: #a0b4d0;
	}
</style>
