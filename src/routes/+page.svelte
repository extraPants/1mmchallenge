<script lang="ts">
	import { goto } from '$app/navigation';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	function formatDate(isoDate: string): string {
		const [year, month, day] = isoDate.split('-').map(Number);
		return new Date(year, month - 1, day).toLocaleDateString();
	}

	function switchBoard(board: 'public' | 'group') {
		const params = new URLSearchParams();
		params.set('board', board);
		if (data.view !== 'meters') params.set('view', data.view);
		goto(`/?${params.toString()}`);
	}

	function switchView(view: string) {
		const params = new URLSearchParams();
		params.set('board', data.board);
		if (view !== 'meters') params.set('view', view);
		goto(`/?${params.toString()}`);
	}

	const heading = $derived(
		data.view === 'meters'
			? `Leaderboard - ${data.currentYear} Progress`
			: `${data.activityTabs.find((tab) => tab.id === data.view)?.label ?? 'Bodyweight'} - ${data.currentYear}`
	);
</script>

<div class="container">
	<h1>1 Million Meter Challenge</h1>
	<p class="subtitle">Track your progress towards 1 million meters!</p>

	{#if data.awaitingGroup}
		<div class="notice">
			You're signed in, but an admin hasn't assigned you to a group yet. You can still log your own
			progress and view the public leaderboard.
		</div>
	{/if}

	<div class="leaderboard">
		<h2>{heading}</h2>

		{#if data.canViewGroup}
			<div class="switcher" role="tablist" aria-label="Leaderboard group">
				<button
					class="switcher-btn"
					class:active={data.board === 'group'}
					onclick={() => switchBoard('group')}
				>
					{data.groupName ?? 'My group'}
				</button>
				<button
					class="switcher-btn"
					class:active={data.board === 'public'}
					onclick={() => switchBoard('public')}
				>
					Public
				</button>
			</div>
		{/if}

		<div class="switcher activity-switcher" role="tablist" aria-label="Challenge view">
			{#each data.activityTabs as tab}
				<button
					class="switcher-btn"
					class:active={data.view === tab.id}
					onclick={() => switchView(tab.id)}
				>
					{tab.label}
				</button>
			{/each}
		</div>

		{#if data.leaderboard.length === 0}
			<p class="empty">
				{#if data.view === 'meters'}
					No participants to show on this leaderboard yet.
				{:else}
					No one on this leaderboard has opted into this activity yet.
				{/if}
			</p>
		{:else}
			<div class="table-container">
				<table>
					<thead>
						<tr>
							<th>Rank</th>
							<th>Name</th>
							<th>{data.view === 'meters' ? 'Sport' : 'Tier'}</th>
							<th>Progress</th>
							<th>Total</th>
							<th>Pace</th>
							<th>Daily Avg</th>
							<th>Completion</th>
						</tr>
					</thead>
					<tbody>
						{#each data.leaderboard as user, index}
							<tr class="clickable-row" onclick={() => (window.location.href = `/user/${user.id}`)}>
								<td class="rank">#{index + 1}</td>
								<td class="name">{user.name}</td>
								<td class="sport">{data.view === 'meters' ? user.sport : (user.tier ?? '—')}</td>
								<td class="progress">
									<div class="progress-bar">
										<div class="progress-fill" style="width: {user.barPercent}%"></div>
										<span class="progress-text">{user.percentage.toFixed(1)}%</span>
									</div>
								</td>
								<td class="meters">{user.totalLabel}</td>
								<td class="avg" class:ahead={user.aheadBehind > 0} class:togo={user.aheadBehind < 0 && !user.completedOn}>
									{user.aheadBehindLabel}
								</td>
								<td class="avg">
									{user.dailyAverage ? `${Math.round(user.dailyAverage).toLocaleString()}${data.view === 'meters' ? 'm' : ' reps'}/day` : '—'}
								</td>
								<td class="completion">
									{#if user.completedOn}
										Done {formatDate(user.completedOn)}
									{:else}
										<div>Year: {user.estimates.year ? formatDate(user.estimates.year) : '—'}</div>
										<div>30d: {user.estimates.month ? formatDate(user.estimates.month) : '—'}</div>
										<div>7d: {user.estimates.week ? formatDate(user.estimates.week) : '—'}</div>
									{/if}
								</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>

			<div class="card-container">
				{#each data.leaderboard as user, index}
					<a href="/user/{user.id}" class="leaderboard-card">
						<div class="card-header">
							<span class="card-rank">#{index + 1}</span>
							<div class="card-name-sport">
								<div class="card-name">{user.name}</div>
								<div class="card-sport">{data.view === 'meters' ? user.sport : (user.tier ?? '—')}</div>
							</div>
						</div>
						<div class="card-progress">
							<div class="card-progress-label">Progress</div>
							<div class="progress-bar">
								<div class="progress-fill" style="width: {user.barPercent}%"></div>
								<span class="progress-text">{user.percentage.toFixed(1)}%</span>
							</div>
						</div>
						<div class="card-stats">
							<div class="card-stat">
								<div class="card-stat-label">Total</div>
								<div class="card-stat-value">{user.totalLabel}</div>
							</div>
							<div class="card-stat">
								<div class="card-stat-label">Pace</div>
								<div class="card-stat-value" class:ahead={user.aheadBehind > 0} class:togo={user.aheadBehind < 0 && !user.completedOn}>
									{user.aheadBehindLabel}
								</div>
							</div>
							<div class="card-stat">
								<div class="card-stat-label">Daily Avg</div>
								<div class="card-stat-value">
									{user.dailyAverage ? `${Math.round(user.dailyAverage).toLocaleString()}${data.view === 'meters' ? 'm' : ''}/day` : '—'}
								</div>
							</div>
						</div>
						<div class="card-estimates">
							<div>Year est. {user.completedOn ? `Done ${formatDate(user.completedOn)}` : user.estimates.year ? formatDate(user.estimates.year) : '—'}</div>
							<div>30-day est. {user.completedOn ? '—' : user.estimates.month ? formatDate(user.estimates.month) : '—'}</div>
							<div>7-day est. {user.completedOn ? '—' : user.estimates.week ? formatDate(user.estimates.week) : '—'}</div>
						</div>
					</a>
				{/each}
			</div>
		{/if}
	</div>
</div>

<style>
	.container {
		max-width: 1200px;
		margin: 0 auto;
		padding: 1rem;
	}

	h1 {
		text-align: center;
		font-size: 2rem;
		margin-bottom: 0.5rem;
		color: #002868;
		font-weight: 700;
		text-shadow: 2px 2px 4px rgba(0, 0, 0, 0.1);
	}

	.subtitle {
		text-align: center;
		font-size: 1rem;
		color: #B22234;
		margin-bottom: 1.5rem;
		font-weight: 500;
	}

	.notice {
		background: #fff3cd;
		border: 1px solid #ffc107;
		color: #856404;
		padding: 0.85rem 1rem;
		border-radius: 0.5rem;
		margin-bottom: 1rem;
		font-weight: 500;
	}

	.switcher {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
		justify-content: center;
		margin-bottom: 1rem;
	}

	.switcher-btn {
		padding: 0.45rem 0.85rem;
		border-radius: 999px;
		border: 1px solid #002868;
		background: white;
		color: #002868;
		font-weight: 600;
		cursor: pointer;
	}

	.switcher-btn.active {
		background: #002868;
		color: white;
	}

	.empty {
		text-align: center;
		padding: 2rem 1rem;
		color: #002868;
	}

	@media (min-width: 768px) {
		.container {
			padding: 2rem;
		}

		h1 {
			font-size: 3rem;
		}

		.subtitle {
			font-size: 1.25rem;
		}
	}

	.leaderboard {
		background: white;
		border-radius: 0.5rem;
		box-shadow: 0 4px 12px rgba(0, 40, 104, 0.2);
		padding: 1rem;
		border: 2px solid #002868;
	}

	.leaderboard h2 {
		font-size: 1.5rem;
		margin-bottom: 1rem;
		color: #002868;
		text-align: center;
		font-weight: 700;
	}

	.table-container {
		display: none;
		overflow-x: auto;
	}

	.card-container {
		display: block;
	}

	.leaderboard-card {
		display: block;
		background: #f9f9f9;
		border: 1px solid #e0e8f5;
		border-radius: 0.5rem;
		padding: 1rem;
		margin-bottom: 1rem;
		text-decoration: none;
		color: inherit;
		transition: all 0.2s ease;
		cursor: pointer;
	}

	.leaderboard-card:hover {
		background: #e0e8f5;
		border-color: #002868;
		transform: translateY(-2px);
		box-shadow: 0 4px 12px rgba(0, 40, 104, 0.2);
	}

	.card-header {
		display: flex;
		align-items: center;
		gap: 1rem;
		margin-bottom: 1rem;
	}

	.card-rank {
		font-size: 1.5rem;
		font-weight: 700;
		color: #002868;
		min-width: 2.5rem;
		text-align: center;
	}

	.card-name-sport {
		flex: 1;
	}

	.card-name {
		font-size: 1.125rem;
		font-weight: 600;
		color: #002868;
		margin-bottom: 0.25rem;
	}

	.card-sport {
		font-size: 0.875rem;
		color: #B22234;
		text-transform: capitalize;
	}

	.card-progress {
		margin-bottom: 1rem;
	}

	.card-progress-label {
		font-size: 0.875rem;
		color: #666;
		margin-bottom: 0.5rem;
		font-weight: 500;
	}

	.card-stats {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: 1rem;
	}

	.card-stat {
		text-align: center;
	}

	.card-stat-label {
		font-size: 0.75rem;
		color: #666;
		margin-bottom: 0.25rem;
	}

	.card-stat-value {
		font-size: 0.875rem;
		font-weight: 600;
		color: #002868;
	}

	.ahead {
		color: #1b7a3a !important;
	}

	.togo {
		color: #002868 !important;
	}

	.card-estimates {
		margin-top: 0.85rem;
		display: grid;
		gap: 0.25rem;
		font-size: 0.85rem;
		font-weight: 600;
		color: #002868;
	}

	table {
		width: 100%;
		border-collapse: collapse;
	}

	@media (min-width: 768px) {
		.leaderboard {
			padding: 2rem;
		}

		.leaderboard h2 {
			font-size: 2rem;
			margin-bottom: 1.5rem;
		}

		.table-container {
			display: block;
		}

		.card-container {
			display: none;
		}
	}

	thead {
		background: linear-gradient(90deg, #002868 0%, #1a4a8a 100%);
	}

	th {
		padding: 1rem;
		text-align: left;
		font-weight: 600;
		color: #ffffff;
		border-bottom: 2px solid #B22234;
	}

	td {
		padding: 1rem;
		border-bottom: 1px solid #e0e8f5;
	}

	tbody tr:hover {
		background-color: #f0f4ff;
	}

	.clickable-row {
		cursor: pointer;
		transition: background-color 0.2s ease;
	}

	.clickable-row:hover {
		background-color: #e0e8f5 !important;
		transform: scale(1.01);
		box-shadow: 0 2px 8px rgba(0, 40, 104, 0.15);
	}

	.rank {
		font-weight: 600;
		color: #002868;
		text-align: center;
	}

	.name {
		font-weight: 500;
	}

	.sport {
		text-transform: capitalize;
	}

	.progress {
		min-width: 200px;
	}

	.progress-bar {
		position: relative;
		width: 100%;
		height: 24px;
		background-color: #e0e8f5;
		border-radius: 12px;
		overflow: hidden;
		border: 1px solid #002868;
	}

	.progress-fill {
		height: 100%;
		background: linear-gradient(90deg, #B22234 0%, #ff4444 100%);
		transition: width 0.3s ease;
	}

	.progress-text {
		position: absolute;
		top: 50%;
		left: 50%;
		transform: translate(-50%, -50%);
		font-size: 0.75rem;
		font-weight: 600;
		color: #333;
		z-index: 1;
	}

	.meters {
		font-weight: 500;
	}

	.avg,
	.completion {
		color: #666;
	}

	:global([data-theme='dark']) .leaderboard {
		background: #1e2749;
		border-color: #4a5d8a;
	}

	:global([data-theme='dark']) h1 {
		color: #e0e8f5;
	}

	:global([data-theme='dark']) .subtitle {
		color: #ff6b6b;
	}

	:global([data-theme='dark']) .leaderboard h2,
	:global([data-theme='dark']) .empty {
		color: #e0e8f5;
	}

	:global([data-theme='dark']) .notice {
		background: #3a2a1a;
		border-color: #ffc107;
		color: #ffe8a3;
	}

	:global([data-theme='dark']) .switcher-btn {
		background: #2a3a5a;
		border-color: #4a5d8a;
		color: #e0e8f5;
	}

	:global([data-theme='dark']) .switcher-btn.active {
		background: #4a5d8a;
		color: white;
	}

	:global([data-theme='dark']) td {
		border-bottom-color: #2a3a5a;
		color: #e0e8f5;
	}

	:global([data-theme='dark']) tbody tr:hover {
		background-color: #2a3a5a;
	}

	:global([data-theme='dark']) .rank {
		color: #a0b4d0;
	}

	:global([data-theme='dark']) .progress-bar {
		background-color: #2a3a5a;
		border-color: #4a5d8a;
	}

	:global([data-theme='dark']) .progress-text {
		color: #ffffff;
	}

	:global([data-theme='dark']) .avg,
	:global([data-theme='dark']) .completion {
		color: #a0b4d0;
	}

	:global([data-theme='dark']) .leaderboard-card {
		background: #2a3a5a;
		border-color: #4a5d8a;
	}

	:global([data-theme='dark']) .card-rank,
	:global([data-theme='dark']) .card-name,
	:global([data-theme='dark']) .card-stat-value {
		color: #e0e8f5;
	}

	:global([data-theme='dark']) .card-sport {
		color: #ff6b6b;
	}

	:global([data-theme='dark']) .card-progress-label,
	:global([data-theme='dark']) .card-stat-label {
		color: #a0b4d0;
	}

	:global([data-theme='dark']) .clickable-row:hover,
	:global([data-theme='dark']) .leaderboard-card:hover {
		background-color: #2a3a5a !important;
		background: #2a3a5a;
		border-color: #4a5d8a;
	}

	:global([data-theme='dark']) .ahead {
		color: #7ddea0 !important;
	}

	:global([data-theme='dark']) .togo,
	:global([data-theme='dark']) .card-estimates {
		color: #e0e8f5 !important;
	}
</style>
