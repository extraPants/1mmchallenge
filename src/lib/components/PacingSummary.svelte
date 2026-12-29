<script lang="ts">
	import { formatEstimateDate, formatPaceRate, type PacingResult } from '$lib/pacing';

	let { pacing, title }: { pacing: PacingResult; title: string } = $props();

	function formatTotal(value: number): string {
		return pacing.unit === 'm' ? `${Math.round(value).toLocaleString()}m` : `${Math.round(value).toLocaleString()} reps`;
	}
</script>

<div class="pacing-card">
	<div class="pacing-title">{title}</div>
	<div class="pacing-total">{formatTotal(pacing.total)} / {formatTotal(pacing.target)}</div>
	<div class="progress-bar-large">
		<div class="progress-fill-large" style="width: {pacing.barPercent}%"></div>
		<span class="progress-text-large">{pacing.percentage.toFixed(1)}%</span>
	</div>
	<div class="ahead-behind" class:ahead={pacing.aheadBehind > 0} class:togo={pacing.aheadBehind < 0 && !pacing.completedOn}>
		{pacing.aheadBehindLabel}
	</div>
	<div class="estimate-list">
		<div class="estimate-row">
			<span>Year pace</span>
			<span>{formatPaceRate(pacing.windows.year.dailyPace, pacing.unit)}</span>
		</div>
		<div class="estimate-row">
			<span>Year estimate</span>
			<span>{formatEstimateDate(pacing.windows.year)}</span>
		</div>
		<div class="estimate-row">
			<span>Last 30 days pace</span>
			<span>{formatPaceRate(pacing.windows.month.dailyPace, pacing.unit)}</span>
		</div>
		<div class="estimate-row">
			<span>Last 30 days estimate</span>
			<span>{formatEstimateDate(pacing.windows.month)}</span>
		</div>
		<div class="estimate-row">
			<span>Last 7 days pace</span>
			<span>{formatPaceRate(pacing.windows.week.dailyPace, pacing.unit)}</span>
		</div>
		<div class="estimate-row">
			<span>Last 7 days estimate</span>
			<span>{formatEstimateDate(pacing.windows.week)}</span>
		</div>
	</div>
</div>

<style>
	.pacing-card {
		background: white;
		padding: 1.25rem;
		border-radius: 0.5rem;
		box-shadow: 0 2px 8px rgba(0, 40, 104, 0.1);
		border: 1px solid #e0e8f5;
	}

	.pacing-title {
		font-size: 0.875rem;
		color: #B22234;
		margin-bottom: 0.5rem;
		font-weight: 600;
	}

	.pacing-total {
		font-size: 1.25rem;
		font-weight: 700;
		color: #002868;
		margin-bottom: 0.75rem;
	}

	.progress-bar-large {
		position: relative;
		width: 100%;
		height: 28px;
		background-color: #e0e8f5;
		border-radius: 14px;
		overflow: hidden;
		border: 1px solid #002868;
		margin-bottom: 0.75rem;
	}

	.progress-fill-large {
		height: 100%;
		background: linear-gradient(90deg, #B22234 0%, #ff4444 100%);
		transition: width 0.3s ease;
	}

	.progress-text-large {
		position: absolute;
		top: 50%;
		left: 50%;
		transform: translate(-50%, -50%);
		font-size: 0.8rem;
		font-weight: 600;
		color: #333;
		z-index: 1;
	}

	.ahead-behind {
		font-weight: 700;
		margin-bottom: 0.85rem;
		color: #002868;
	}

	.ahead-behind.ahead {
		color: #1b7a3a;
	}

	.ahead-behind.togo {
		color: #002868;
	}

	.estimate-list {
		display: flex;
		flex-direction: column;
		gap: 0.65rem;
	}

	.estimate-row {
		display: flex;
		justify-content: space-between;
		align-items: baseline;
		gap: 1rem;
		font-size: 0.9rem;
		color: #002868;
	}

	.estimate-row span:first-child {
		color: #666;
	}

	.estimate-row span:last-child {
		font-weight: 600;
		text-align: right;
	}

	:global([data-theme='dark']) .pacing-card {
		background: #1e2749;
		border-color: #4a5d8a;
	}

	:global([data-theme='dark']) .pacing-title {
		color: #ff6b6b;
	}

	:global([data-theme='dark']) .pacing-total,
	:global([data-theme='dark']) .ahead-behind,
	:global([data-theme='dark']) .estimate-row,
	:global([data-theme='dark']) .estimate-row span:last-child {
		color: #e0e8f5;
	}

	:global([data-theme='dark']) .ahead-behind.ahead {
		color: #7ddea0;
	}

	:global([data-theme='dark']) .ahead-behind.togo {
		color: #e0e8f5;
	}

	:global([data-theme='dark']) .estimate-row span:first-child {
		color: #a8b8d8;
	}

	:global([data-theme='dark']) .progress-bar-large {
		background-color: #2a3a5a;
		border-color: #4a5d8a;
	}

	:global([data-theme='dark']) .progress-text-large {
		color: #ffffff;
	}
</style>
