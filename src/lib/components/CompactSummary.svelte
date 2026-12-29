<script lang="ts">
	import PacingSummary from '$lib/components/PacingSummary.svelte';
	import type { BodyweightStrip } from '$lib/dashboard';
	import type { PacingResult } from '$lib/pacing';

	let {
		title,
		meta,
		pacing,
		paceLabel,
		neededLabel,
		bodyweightPacing,
		year,
		sportName,
		heading = 'h2'
	}: {
		title: string;
		meta: string;
		pacing: PacingResult;
		paceLabel: string;
		neededLabel: string;
		bodyweightPacing: BodyweightStrip[];
		year: number;
		sportName: string;
		heading?: 'h1' | 'h2';
	} = $props();

	function formatDate(isoDate: string): string {
		const [yearNum, month, day] = isoDate.split('-').map(Number);
		return `${month}/${day}/${yearNum}`;
	}
</script>

<section class="hero-card">
	<div class="hero-header">
		<div>
			{#if heading === 'h1'}
				<h1 class="hero-title">{title}</h1>
			{:else}
				<h2 class="hero-title">{title}</h2>
			{/if}
			<p class="hero-meta">{meta}</p>
		</div>
		<div class="hero-percent">{pacing.percentage.toFixed(1)}%</div>
	</div>
	<div class="meter-bar" aria-hidden="true">
		<div class="meter-fill" style="width: {pacing.barPercent}%"></div>
	</div>
	<div class="hero-stats">
		<div>
			<div class="stat-label">Total</div>
			<div class="stat-value">{Math.round(pacing.total).toLocaleString()}m</div>
		</div>
		{#if pacing.completedOn}
			<div>
				<div class="stat-label">Daily avg</div>
				<div class="stat-value">{paceLabel}</div>
			</div>
			<div>
				<div class="stat-label">Completed</div>
				<div class="stat-value done">{formatDate(pacing.completedOn)}</div>
			</div>
		{:else}
			<div>
				<div class="stat-label">Needed/day</div>
				<div class="stat-value">{neededLabel}</div>
			</div>
			<div>
				<div class="stat-label">Est. finish</div>
				<div class="stat-value">
					{pacing.windows.year.estimatedCompletion ? formatDate(pacing.windows.year.estimatedCompletion) : '—'}
				</div>
			</div>
		{/if}
	</div>
	{#if !pacing.completedOn}
		<p class="hero-sub">
			Avg {paceLabel}
			· 30d {pacing.windows.month.estimatedCompletion ? formatDate(pacing.windows.month.estimatedCompletion) : '—'}
			· 7d {pacing.windows.week.estimatedCompletion ? formatDate(pacing.windows.week.estimatedCompletion) : '—'}
		</p>
	{/if}
	{#if bodyweightPacing.length > 0}
		<div class="bw-list">
			{#each bodyweightPacing as challenge}
				<div class="bw-strip">
					<div class="bw-line">
						<span>{challenge.label} · {challenge.total.toLocaleString()} / {challenge.target.toLocaleString()} ({challenge.percentage.toFixed(1)}%)</span>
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
	<PacingSummary {pacing} title={`1M meters (${year} · ${sportName})`} />
	{#each bodyweightPacing as item}
		<PacingSummary pacing={item.pacing} title={`${item.label} (${year} · ${item.tier})`} />
	{/each}
</details>

<style>
	.hero-card,
	.full-pacing {
		background: white;
		border: 2px solid #002868;
		border-radius: 0.55rem;
		padding: 0.75rem 0.8rem;
		margin-bottom: 0.75rem;
	}

	.hero-header,
	.bw-line {
		display: flex;
		justify-content: space-between;
		align-items: baseline;
		gap: 0.6rem;
	}

	.bw-line {
		flex-wrap: wrap;
		gap: 0.15rem 0.5rem;
		font-size: 0.74rem;
		font-weight: 600;
		color: #002868;
		margin-bottom: 0.15rem;
	}

	.bw-line span:first-child {
		min-width: 0;
		flex: 1 1 12rem;
	}

	.bw-line span:last-child {
		white-space: nowrap;
		margin-left: auto;
	}

	.hero-title {
		font-size: 1.35rem;
		color: #002868;
		margin: 0;
	}

	.hero-meta {
		color: #5b6b88;
		font-size: 0.75rem;
		margin: 0.15rem 0 0;
	}

	.hero-percent {
		font-weight: 700;
		color: #b22234;
	}

	.meter-bar,
	.bw-bar {
		width: 100%;
		background: #e0e8f5;
		border-radius: 999px;
		overflow: hidden;
	}

	.meter-bar {
		height: 6px;
		margin: 0.45rem 0;
	}

	.bw-bar {
		height: 4px;
	}

	.meter-fill {
		height: 100%;
		background: linear-gradient(90deg, #b22234 0%, #ff4444 100%);
	}

	.bw-fill {
		height: 100%;
		background: #3d6cb3;
	}

	.bw-fill.done {
		background: #1b7a3a;
	}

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

	.done {
		color: #1b7a3a;
	}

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

	.full-pacing summary {
		cursor: pointer;
		font-weight: 700;
		color: #002868;
		min-height: 32px;
	}

	.full-pacing :global(.pacing-card) {
		margin-top: 0.6rem;
	}

	:global([data-theme='dark']) .hero-card,
	:global([data-theme='dark']) .full-pacing {
		background: #1e2749;
		border-color: #4a5d8a;
	}

	:global([data-theme='dark']) h1.hero-title,
	:global([data-theme='dark']) h2.hero-title,
	:global([data-theme='dark']) .stat-value,
	:global([data-theme='dark']) .bw-line,
	:global([data-theme='dark']) .full-pacing summary {
		color: #e0e8f5;
	}

	:global([data-theme='dark']) .hero-percent {
		color: #ff6b6b;
	}

	:global([data-theme='dark']) .done {
		color: #7ddea0;
	}

	:global([data-theme='dark']) .meter-bar,
	:global([data-theme='dark']) .bw-bar {
		background: #2a3a5a;
	}
</style>
