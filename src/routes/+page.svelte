<script lang="ts">
	import { goto } from '$app/navigation';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
	let expanded = $state<Record<string, boolean>>({});

	type BoardStats = {
		totalLabel: string;
		remainingLabel: string;
		paceLabel: string;
		aheadBehindLabel: string;
		aheadBehind: number;
		completedOn: string | null;
		estimates: { year: string | null; month: string | null; week: string | null };
	};

	function formatDate(isoDate: string): string {
		const [year, month, day] = isoDate.split('-').map(Number);
		return `${month}/${day}/${year}`;
	}

	function displaySport(sport: string): string {
		return sport === 'Run_Walk_int' ? 'Run/Walk' : sport;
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

	function estimateLine(item: BoardStats): string {
		if (item.completedOn) return `Done ${formatDate(item.completedOn)}`;
		const year = item.estimates.year ? formatDate(item.estimates.year) : '—';
		return year;
	}

	function windowLine(item: BoardStats): string {
		if (item.completedOn) return '';
		const month = item.estimates.month ? formatDate(item.estimates.month) : '—';
		const week = item.estimates.week ? formatDate(item.estimates.week) : '—';
		return `30d ${month} · 7d ${week}`;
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
								<td class="sport">{displaySport(user.sport)}</td>
								<td class="progress">
									<div class="progress-bar">
										<div class="progress-fill" style="width: {user.barPercent}%"></div>
										<span class="progress-text">{user.percentage.toFixed(1)}%</span>
									</div>
								</td>
								<td class="meters">
									<div>{user.totalLabel}</div>
									{#if !user.completedOn}
										<div class="stat-note">{user.remainingLabel}</div>
									{/if}
								</td>
								<td class="avg">
									{#if user.completedOn}
										<div class="stat-kicker">Daily avg</div>
									{/if}
									<div>{user.paceLabel}</div>
									{#if !user.completedOn}
										<div class="stat-note" class:ahead={user.aheadBehind > 0} class:togo={user.aheadBehind < 0}>
											{user.aheadBehindLabel}
										</div>
									{/if}
								</td>
								<td class="completion">
									<div>{estimateLine(user)}</div>
									{#if windowLine(user)}
										<div class="stat-note">{windowLine(user)}</div>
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
										<td class="meters">
											<div>{challenge.totalLabel}</div>
											{#if !challenge.completedOn}
												<div class="stat-note">{challenge.remainingLabel}</div>
											{/if}
										</td>
										<td class="avg">
											{#if challenge.completedOn}
												<div class="stat-kicker">Daily avg</div>
											{/if}
											<div>{challenge.paceLabel}</div>
											{#if !challenge.completedOn}
												<div class="stat-note" class:ahead={challenge.aheadBehind > 0} class:togo={challenge.aheadBehind < 0}>
													{challenge.aheadBehindLabel}
												</div>
											{/if}
										</td>
										<td class="completion">
											<div>{estimateLine(challenge)}</div>
											{#if windowLine(challenge)}
												<div class="stat-note">{windowLine(challenge)}</div>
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
								<div class="card-sport">{displaySport(user.sport)}</div>
							</div>
						</div>
						<div class="progress-bar">
							<div class="progress-fill" style="width: {user.barPercent}%"></div>
							<span class="progress-text">{user.percentage.toFixed(1)}%</span>
						</div>
						<div class="card-stats">
							<div class="card-stat">
								<div class="card-stat-label">Total</div>
								<div class="card-stat-value">{user.totalLabel}</div>
							</div>
							<div class="card-stat">
								<div class="card-stat-label">{user.completedOn ? 'Daily avg' : 'Pace'}</div>
								<div class="card-stat-value">{user.paceLabel}</div>
							</div>
							<div class="card-stat">
								<div class="card-stat-label">{user.completedOn ? 'Completed' : 'Est. completion'}</div>
								<div class="card-stat-value">{estimateLine(user)}</div>
							</div>
						</div>
						{#if !user.completedOn}
							<div class="card-notes">
								<span>{user.remainingLabel}</span>
								<span class:ahead={user.aheadBehind > 0} class:togo={user.aheadBehind < 0}>{user.aheadBehindLabel}</span>
								{#if windowLine(user)}<span>{windowLine(user)}</span>{/if}
							</div>
						{/if}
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
											<div class="card-stats sub-stats">
												<div class="card-stat">
													<div class="card-stat-label">Total</div>
													<div class="card-stat-value">{challenge.totalLabel}</div>
												</div>
												<div class="card-stat">
													<div class="card-stat-label">{challenge.completedOn ? 'Daily avg' : 'Pace'}</div>
													<div class="card-stat-value">{challenge.paceLabel}</div>
												</div>
												<div class="card-stat">
													<div class="card-stat-label">{challenge.completedOn ? 'Completed' : 'Est. completion'}</div>
													<div class="card-stat-value">{estimateLine(challenge)}</div>
												</div>
											</div>
											{#if !challenge.completedOn}
												<div class="card-notes">
													<span>{challenge.remainingLabel}</span>
													<span class:ahead={challenge.aheadBehind > 0} class:togo={challenge.aheadBehind < 0}>{challenge.aheadBehindLabel}</span>
													{#if windowLine(challenge)}<span>{windowLine(challenge)}</span>{/if}
												</div>
											{/if}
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
		padding: 0.75rem;
	}

	h1 {
		text-align: center;
		font-size: 1.55rem;
		margin-bottom: 0.25rem;
		color: #002868;
		font-weight: 700;
	}

	.subtitle {
		text-align: center;
		font-size: 0.9rem;
		color: #B22234;
		margin-bottom: 0.85rem;
		font-weight: 500;
	}

	.notice {
		background: #fff3cd;
		border: 1px solid #ffc107;
		color: #856404;
		padding: 0.7rem 0.85rem;
		border-radius: 0.5rem;
		margin-bottom: 0.75rem;
		font-weight: 500;
	}

	.switcher {
		display: flex;
		flex-wrap: wrap;
		gap: 0.4rem;
		justify-content: center;
		margin-bottom: 0.7rem;
	}

	.switcher-btn {
		padding: 0.35rem 0.75rem;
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
		padding: 1.25rem 1rem;
		color: #002868;
	}

	.leaderboard {
		background: white;
		border-radius: 0.5rem;
		box-shadow: 0 4px 12px rgba(0, 40, 104, 0.2);
		padding: 0.7rem;
		border: 2px solid #002868;
	}

	.leaderboard h2 {
		font-size: 1.15rem;
		margin-bottom: 0.65rem;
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
		border-radius: 0.45rem;
		padding: 0.55rem 0.65rem 0.6rem;
		margin-bottom: 0.5rem;
		text-decoration: none;
		color: inherit;
	}

	.expand-btn {
		margin-top: 0.3rem;
		padding: 0;
		border: none;
		background: none;
		color: #002868;
		font-weight: 600;
		font-size: 0.75rem;
		cursor: pointer;
	}

	.sub-row {
		background: #f4f7fd;
	}

	.sub-name {
		font-weight: 600;
		color: #002868;
		font-size: 0.85rem;
	}

	.sub-tier {
		font-size: 0.7rem;
		color: #B22234;
		text-transform: capitalize;
		font-weight: 500;
	}

	.sub-bar {
		height: 14px;
	}

	.sub-list {
		margin-top: 0.45rem;
		display: grid;
		gap: 0.4rem;
	}

	.sub-card {
		padding: 0.45rem 0.5rem;
		border: 1px solid #e0e8f5;
		border-radius: 0.4rem;
		background: white;
	}

	.sub-stats {
		margin-top: 0.35rem;
	}

	a.card-name {
		text-decoration: none;
	}

	.card-header {
		display: flex;
		align-items: center;
		gap: 0.55rem;
		margin-bottom: 0.4rem;
	}

	.card-rank {
		font-size: 1rem;
		font-weight: 700;
		color: #002868;
		min-width: 1.8rem;
	}

	.card-name-sport {
		flex: 1;
		display: flex;
		justify-content: space-between;
		align-items: baseline;
		gap: 0.5rem;
	}

	.card-name {
		font-size: 0.98rem;
		font-weight: 600;
		color: #002868;
	}

	.card-sport {
		font-size: 0.75rem;
		color: #B22234;
		text-transform: capitalize;
	}

	.card-stats {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: 0.4rem;
		margin-top: 0.4rem;
	}

	.card-stat {
		text-align: left;
	}

	.card-stat-label,
	.stat-kicker {
		font-size: 0.68rem;
		color: #666;
		margin-bottom: 0.08rem;
	}

	.card-stat-value {
		font-size: 0.8rem;
		font-weight: 700;
		color: #002868;
		line-height: 1.2;
	}

	.stat-note {
		margin-top: 0.08rem;
		font-size: 0.68rem;
		font-weight: 600;
		color: #44557a;
		line-height: 1.2;
	}

	.card-notes {
		display: flex;
		flex-wrap: wrap;
		gap: 0.2rem 0.65rem;
		margin-top: 0.28rem;
		font-size: 0.7rem;
		font-weight: 600;
		color: #44557a;
	}

	.ahead {
		color: #1b7a3a !important;
	}

	.togo {
		color: #002868 !important;
	}

	table {
		width: 100%;
		border-collapse: collapse;
	}

	thead {
		background: linear-gradient(90deg, #002868 0%, #1a4a8a 100%);
	}

	th {
		padding: 0.55rem 0.6rem;
		text-align: left;
		font-weight: 600;
		color: #ffffff;
		border-bottom: 2px solid #B22234;
		font-size: 0.85rem;
	}

	td {
		padding: 0.5rem 0.6rem;
		border-bottom: 1px solid #e0e8f5;
		vertical-align: top;
		font-size: 0.88rem;
	}

	tbody tr:hover {
		background-color: #f0f4ff;
	}

	.clickable-row {
		cursor: pointer;
	}

	.clickable-row:hover {
		background-color: #e0e8f5 !important;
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
		min-width: 140px;
	}

	.progress-bar {
		position: relative;
		width: 100%;
		height: 18px;
		background-color: #e0e8f5;
		border-radius: 9px;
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
		font-size: 0.68rem;
		font-weight: 600;
		color: #333;
		z-index: 1;
	}

	.meters,
	.avg,
	.completion {
		color: #002868;
		font-weight: 600;
	}

	@media (min-width: 768px) {
		.container {
			padding: 1.5rem;
		}

		h1 {
			font-size: 2.4rem;
		}

		.subtitle {
			font-size: 1.1rem;
			margin-bottom: 1.25rem;
		}

		.leaderboard {
			padding: 1.15rem;
		}

		.leaderboard h2 {
			font-size: 1.5rem;
			margin-bottom: 0.9rem;
		}

		.table-container {
			display: block;
		}

		.card-container {
			display: none;
		}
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

	:global([data-theme='dark']) td,
	:global([data-theme='dark']) .meters,
	:global([data-theme='dark']) .avg,
	:global([data-theme='dark']) .completion {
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

	:global([data-theme='dark']) .leaderboard-card {
		background: #2a3a5a;
		border-color: #4a5d8a;
	}

	:global([data-theme='dark']) .card-rank,
	:global([data-theme='dark']) .card-name,
	:global([data-theme='dark']) .card-stat-value,
	:global([data-theme='dark']) .expand-btn,
	:global([data-theme='dark']) .sub-name {
		color: #e0e8f5;
	}

	:global([data-theme='dark']) .sub-row,
	:global([data-theme='dark']) .sub-card {
		background: #243352;
		border-color: #4a5d8a;
	}

	:global([data-theme='dark']) .sub-tier,
	:global([data-theme='dark']) .card-sport {
		color: #ff6b6b;
	}

	:global([data-theme='dark']) .card-stat-label,
	:global([data-theme='dark']) .stat-kicker,
	:global([data-theme='dark']) .stat-note,
	:global([data-theme='dark']) .card-notes {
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

	:global([data-theme='dark']) .togo {
		color: #e0e8f5 !important;
	}
</style>
