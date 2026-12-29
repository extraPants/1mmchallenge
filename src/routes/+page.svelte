<script lang="ts">
	import { goto } from '$app/navigation';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
	let expanded = $state<Record<string, boolean>>({});

	function formatDate(isoDate: string): string {
		const [year, month, day] = isoDate.split('-').map(Number);
		return new Date(year, month - 1, day).toLocaleDateString();
	}

	function switchBoard(board: 'public' | 'group') {
		goto(`/?board=${board}`);
	}

	function toggleBodyweight(userId: string, event: Event) {
		event.preventDefault();
		event.stopPropagation();
		expanded[userId] = !expanded[userId];
	}

	function challengeLabel(count: number): string {
		return count === 1 ? '1 bodyweight challenge' : `${count} bodyweight challenges`;
	}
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
		<h2>Leaderboard - {data.currentYear} Progress</h2>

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

		{#if data.leaderboard.length === 0}
			<p class="empty">No participants to show on this leaderboard yet.</p>
		{:else}
			<div class="table-container">
				<table>
					<thead>
						<tr>
							<th>Rank</th>
							<th>Name</th>
							<th>Sport</th>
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
								<td class="name">
									<div>{user.name}</div>
									{#if user.bodyweight.length > 0}
										<button
											type="button"
											class="expand-btn"
											aria-expanded={Boolean(expanded[user.id])}
											onclick={(event) => toggleBodyweight(user.id, event)}
										>
											{expanded[user.id] ? '▾' : '▸'} {challengeLabel(user.bodyweight.length)}
										</button>
									{/if}
								</td>
								<td class="sport">{user.sport}</td>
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
									{user.dailyAverage ? `${Math.round(user.dailyAverage).toLocaleString()}m/day` : '—'}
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
							{#if expanded[user.id]}
								{#each user.bodyweight as challenge}
									<tr class="sub-row">
										<td></td>
										<td class="sub-name">{challenge.label}<div class="sub-tier">{challenge.tier}</div></td>
										<td></td>
										<td class="progress">
											<div class="progress-bar sub-bar">
												<div class="progress-fill" style="width: {challenge.barPercent}%"></div>
												<span class="progress-text">{challenge.percentage.toFixed(1)}%</span>
											</div>
										</td>
										<td class="meters">{challenge.totalLabel}</td>
										<td class="avg" class:ahead={challenge.aheadBehind > 0} class:togo={challenge.aheadBehind < 0 && !challenge.completedOn}>
											{challenge.aheadBehindLabel}
										</td>
										<td class="avg">
											{challenge.dailyAverage ? `${Math.round(challenge.dailyAverage).toLocaleString()} reps/day` : '—'}
										</td>
										<td class="completion">
											{#if challenge.completedOn}
												Done {formatDate(challenge.completedOn)}
											{:else}
												<div>Year: {challenge.estimates.year ? formatDate(challenge.estimates.year) : '—'}</div>
												<div>30d: {challenge.estimates.month ? formatDate(challenge.estimates.month) : '—'}</div>
												<div>7d: {challenge.estimates.week ? formatDate(challenge.estimates.week) : '—'}</div>
											{/if}
										</td>
									</tr>
								{/each}
							{/if}
						{/each}
					</tbody>
				</table>
			</div>

			<div class="card-container">
				{#each data.leaderboard as user, index}
					<div class="leaderboard-card">
						<div class="card-header">
							<span class="card-rank">#{index + 1}</span>
							<div class="card-name-sport">
								<a href="/user/{user.id}" class="card-name">{user.name}</a>
								<div class="card-sport">{user.sport}</div>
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
									{user.dailyAverage ? `${Math.round(user.dailyAverage).toLocaleString()}m/day` : '—'}
								</div>
							</div>
						</div>
						<div class="card-estimates">
							<div>Year est. {user.completedOn ? `Done ${formatDate(user.completedOn)}` : user.estimates.year ? formatDate(user.estimates.year) : '—'}</div>
							<div>30-day est. {user.completedOn ? '—' : user.estimates.month ? formatDate(user.estimates.month) : '—'}</div>
							<div>7-day est. {user.completedOn ? '—' : user.estimates.week ? formatDate(user.estimates.week) : '—'}</div>
						</div>
						{#if user.bodyweight.length > 0}
							<button
								type="button"
								class="expand-btn"
								aria-expanded={Boolean(expanded[user.id])}
								onclick={(event) => toggleBodyweight(user.id, event)}
							>
								{expanded[user.id] ? '▾' : '▸'} {challengeLabel(user.bodyweight.length)}
							</button>
							{#if expanded[user.id]}
								<div class="sub-list">
									{#each user.bodyweight as challenge}
										<div class="sub-card">
											<div class="sub-name">{challenge.label} · {challenge.tier}</div>
											<div class="progress-bar sub-bar">
												<div class="progress-fill" style="width: {challenge.barPercent}%"></div>
												<span class="progress-text">{challenge.percentage.toFixed(1)}%</span>
											</div>
											<div class="sub-meta">
												<span>{challenge.totalLabel}</span>
												<span class:ahead={challenge.aheadBehind > 0} class:togo={challenge.aheadBehind < 0 && !challenge.completedOn}>
													{challenge.aheadBehindLabel}
												</span>
											</div>
											<div class="card-estimates">
												<div>Year est. {challenge.completedOn ? `Done ${formatDate(challenge.completedOn)}` : challenge.estimates.year ? formatDate(challenge.estimates.year) : '—'}</div>
												<div>30-day est. {challenge.completedOn ? '—' : challenge.estimates.month ? formatDate(challenge.estimates.month) : '—'}</div>
												<div>7-day est. {challenge.completedOn ? '—' : challenge.estimates.week ? formatDate(challenge.estimates.week) : '—'}</div>
											</div>
										</div>
									{/each}
								</div>
							{/if}
						{/if}
					</div>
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
	}

	.expand-btn {
		margin-top: 0.4rem;
		padding: 0.2rem 0;
		border: none;
		background: none;
		color: #002868;
		font-weight: 600;
		font-size: 0.8rem;
		cursor: pointer;
	}

	.sub-row {
		background: #f4f7fd;
	}

	.sub-name {
		font-weight: 600;
		color: #002868;
	}

	.sub-tier {
		font-size: 0.75rem;
		color: #B22234;
		text-transform: capitalize;
		font-weight: 500;
	}

	.sub-bar {
		height: 18px;
	}

	.sub-list {
		margin-top: 0.75rem;
		display: grid;
		gap: 0.75rem;
	}

	.sub-card {
		padding: 0.75rem;
		border: 1px solid #e0e8f5;
		border-radius: 0.45rem;
		background: white;
	}

	.sub-meta {
		display: flex;
		justify-content: space-between;
		gap: 0.75rem;
		margin-top: 0.5rem;
		font-size: 0.85rem;
		font-weight: 600;
		color: #002868;
	}

	a.card-name {
		text-decoration: none;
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
	:global([data-theme='dark']) .card-stat-value,
	:global([data-theme='dark']) .expand-btn,
	:global([data-theme='dark']) .sub-name,
	:global([data-theme='dark']) .sub-meta {
		color: #e0e8f5;
	}

	:global([data-theme='dark']) .sub-row,
	:global([data-theme='dark']) .sub-card {
		background: #243352;
		border-color: #4a5d8a;
	}

	:global([data-theme='dark']) .sub-tier {
		color: #ff6b6b;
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
