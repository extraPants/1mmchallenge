<script lang="ts">
	import { goto } from '$app/navigation';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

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

	function estimateDate(isoDate: string | null): string {
		return isoDate ? formatDate(isoDate) : '—';
	}
</script>

<div class="container">
	<h1>1 Million Meter Challenge</h1>
	<p class="subtitle">Track your progress towards 1 million meters and annual bodyweight rep goals!</p>

	{#if data.awaitingGroup}
		<div class="notice">
			You're signed in, but an admin hasn't assigned you to a group yet. You can still log your own
			progress and view the public leaderboard.
		</div>
	{/if}

	<div class="leaderboard">
		<h2>Leaderboard · {data.currentYear}</h2>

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
			<div class="card-list">
				{#each data.leaderboard as user, index}
					<a class="leaderboard-card" href="/user/{user.id}">
						<div class="card-header">
							<div class="card-identity">
								<span class="card-rank">#{index + 1}</span>
								<span class="card-name">{user.name}</span>
							</div>
							<div class="card-meta">{displaySport(user.sport)} · {user.percentage.toFixed(1)}%</div>
						</div>
						<div class="meter-bar" aria-hidden="true">
							<div class="meter-fill" style="width: {user.barPercent}%"></div>
						</div>
						<div class="card-stats">
							<div class="card-stat">
								<div class="card-stat-label">Total</div>
								<div class="card-stat-value">{user.totalLabel}</div>
							</div>
							{#if user.completedOn}
								<div class="card-stat">
									<div class="card-stat-label">Daily avg</div>
									<div class="card-stat-value">{user.paceLabel}</div>
								</div>
								<div class="card-stat">
									<div class="card-stat-label">Completed</div>
									<div class="card-stat-value done">{formatDate(user.completedOn)}</div>
								</div>
							{:else}
								<div class="card-stat">
									<div class="card-stat-label">Needed/day</div>
									<div class="card-stat-value">{user.neededLabel}</div>
								</div>
								<div class="card-stat">
									<div class="card-stat-label">Est. finish</div>
									<div class="card-stat-value">{estimateDate(user.estimates.year)}</div>
								</div>
							{/if}
						</div>
						{#if user.bodyweight.length > 0}
							<div class="bw-list">
								{#each user.bodyweight as challenge}
									<div class="bw-strip">
										<div class="bw-line">
											<span>{challenge.label} · {challenge.total.toLocaleString()} / {challenge.target.toLocaleString()} ({challenge.percentage.toFixed(1)}%)</span>
											{#if challenge.completedOn}
												<span class="done">Done {formatDate(challenge.completedOn)} ({challenge.dailyAvgShort})</span>
											{:else}
												<span>Need {challenge.neededShort} · Est {estimateDate(challenge.estimates.year)}</span>
											{/if}
										</div>
										<div class="bw-bar" aria-hidden="true">
											<div
												class="bw-fill"
												class:done={Boolean(challenge.completedOn)}
												style="width: {challenge.barPercent}%"
											></div>
										</div>
									</div>
								{/each}
							</div>
						{/if}
					</a>
				{/each}
			</div>
		{/if}
	</div>
</div>

<style>
	.container {
		max-width: 720px;
		margin: 0 auto;
		padding: 0.55rem 0.65rem 1.25rem;
	}

	h1 {
		text-align: center;
		font-size: 1.25rem;
		margin-bottom: 0.1rem;
		color: #002868;
		font-weight: 700;
	}

	.subtitle {
		text-align: center;
		font-size: 0.78rem;
		color: #B22234;
		margin-bottom: 0.55rem;
		font-weight: 500;
	}

	.notice {
		background: #fff3cd;
		border: 1px solid #ffc107;
		color: #856404;
		padding: 0.55rem 0.7rem;
		border-radius: 0.45rem;
		margin-bottom: 0.55rem;
		font-weight: 500;
		font-size: 0.82rem;
	}

	.leaderboard {
		background: white;
		border-radius: 0.5rem;
		box-shadow: 0 4px 12px rgba(0, 40, 104, 0.16);
		padding: 0.55rem;
		border: 2px solid #002868;
	}

	.leaderboard h2 {
		font-size: 1rem;
		margin-bottom: 0.45rem;
		color: #002868;
		text-align: center;
		font-weight: 700;
	}

	.switcher {
		display: flex;
		flex-wrap: wrap;
		gap: 0.35rem;
		justify-content: center;
		margin-bottom: 0.5rem;
	}

	.switcher-btn {
		padding: 0.28rem 0.7rem;
		border-radius: 999px;
		border: 1px solid #002868;
		background: white;
		color: #002868;
		font-weight: 600;
		font-size: 0.8rem;
		cursor: pointer;
	}

	.switcher-btn.active {
		background: #002868;
		color: white;
	}

	.empty {
		text-align: center;
		padding: 1rem;
		color: #002868;
	}

	.card-list {
		display: grid;
		gap: 8px;
	}

	.leaderboard-card {
		display: block;
		background: #f9f9f9;
		border: 1px solid #e0e8f5;
		border-radius: 0.45rem;
		padding: 9px 11px;
		text-decoration: none;
		color: inherit;
	}

	.card-header {
		display: flex;
		justify-content: space-between;
		align-items: baseline;
		gap: 0.5rem;
		margin-bottom: 0.28rem;
	}

	.card-identity {
		display: flex;
		align-items: baseline;
		gap: 0.35rem;
		min-width: 0;
	}

	.card-rank {
		font-size: 0.82rem;
		font-weight: 700;
		color: #002868;
	}

	.card-name {
		font-size: 0.92rem;
		font-weight: 700;
		color: #002868;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.card-meta {
		font-size: 0.72rem;
		font-weight: 600;
		color: #B22234;
		white-space: nowrap;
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
	}

	.meter-fill {
		height: 100%;
		background: linear-gradient(90deg, #B22234 0%, #ff4444 100%);
	}

	.card-stats {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: 0.35rem;
		margin-top: 0.35rem;
	}

	.card-stat-label {
		font-size: 0.64rem;
		color: #66758f;
		line-height: 1.1;
	}

	.card-stat-value {
		font-size: 0.78rem;
		font-weight: 700;
		color: #002868;
		line-height: 1.2;
	}

	.done {
		color: #1b7a3a;
	}

	.bw-list {
		margin-top: 7px;
		padding-top: 6px;
		border-top: 1px solid #e0e8f5;
		display: grid;
		gap: 6px;
	}

	.bw-line {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		align-items: baseline;
		gap: 0.15rem 0.5rem;
		font-size: 0.7rem;
		font-weight: 600;
		color: #002868;
		margin-bottom: 0.18rem;
	}

	.bw-line span:first-child {
		min-width: 0;
		flex: 1 1 11rem;
	}

	.bw-line span:last-child {
		white-space: nowrap;
		margin-left: auto;
	}

	.bw-bar {
		height: 4px;
	}

	.bw-fill {
		height: 100%;
		background: #3d6cb3;
	}

	.bw-fill.done {
		background: #1b7a3a;
	}

	@media (min-width: 768px) {
		.container {
			padding: 1.25rem;
		}

		h1 {
			font-size: 2rem;
		}

		.subtitle {
			font-size: 1rem;
			margin-bottom: 0.9rem;
		}

		.leaderboard {
			padding: 0.9rem;
		}

		.leaderboard h2 {
			font-size: 1.25rem;
		}
	}

	:global([data-theme='dark']) .leaderboard,
	:global([data-theme='dark']) .leaderboard-card {
		background: #1e2749;
		border-color: #4a5d8a;
	}

	:global([data-theme='dark']) .leaderboard-card {
		background: #2a3a5a;
	}

	:global([data-theme='dark']) h1,
	:global([data-theme='dark']) .leaderboard h2,
	:global([data-theme='dark']) .card-rank,
	:global([data-theme='dark']) .card-name,
	:global([data-theme='dark']) .card-stat-value,
	:global([data-theme='dark']) .bw-line,
	:global([data-theme='dark']) .empty {
		color: #e0e8f5;
	}

	:global([data-theme='dark']) .subtitle,
	:global([data-theme='dark']) .card-meta {
		color: #ff6b6b;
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
	}

	:global([data-theme='dark']) .meter-bar,
	:global([data-theme='dark']) .bw-bar,
	:global([data-theme='dark']) .bw-list {
		background: #243352;
		border-color: #4a5d8a;
	}

	:global([data-theme='dark']) .card-stat-label {
		color: #a0b4d0;
	}

	:global([data-theme='dark']) .done {
		color: #7ddea0;
	}
</style>
