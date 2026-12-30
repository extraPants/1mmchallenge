<script lang="ts">
	import type { PageData } from './$types';
	import { formatEasternDateTime } from '$lib/timezone';
	import { goto } from '$app/navigation';
	import CompactSummary from '$lib/components/CompactSummary.svelte';
	import GroupBests from '$lib/components/GroupBests.svelte';
	import ProgressChart from '$lib/components/ProgressChart.svelte';
	import {
		activityLabel,
		formatBundleRecentLabel,
		groupBodyweightEntriesForRecent,
		type BodyweightActivity
	} from '$lib/bodyweight';

	let { data }: { data: PageData } = $props();

	type RecentFilter = 'all' | 'meters' | BodyweightActivity;

	let recentFilter = $state<RecentFilter>('all');
	let showAllEntries = $state(false);
	const PREVIEW_COUNT = 5;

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
		const bodyItems = groupBodyweightEntriesForRecent(
			data.bodyweightEntries,
			recentFilter === 'all'
		).map((grouped) => {
			if (grouped.kind === 'bundle') {
				const entry = grouped.representative;
				return {
					key: `bundle-${grouped.bundleId}`,
					filter: 'all' as RecentFilter,
					label: '5/10/15 Bundle',
					amount: formatBundleRecentLabel(grouped.sets),
					entry_date: entry.entry_date,
					entry_time: entry.entry_time,
					entry_timestamp: entry.entry_timestamp,
					created_at: entry.created_at
				};
			}
			const entry = grouped.entry;
			return {
				key: `bw-${entry.id}`,
				filter: entry.activity as RecentFilter,
				label: activityLabel(entry.activity),
				amount: `${entry.reps.toLocaleString()} reps`,
				entry_date: entry.entry_date,
				entry_time: entry.entry_time,
				entry_timestamp: entry.entry_timestamp,
				created_at: entry.created_at
			};
		});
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
	{#if !data.user || !data.pacing || !data.meterComparisons}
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

		<CompactSummary
			title={data.user.name}
			meta={`${data.groupName ?? 'Public'} · ${sportName} · ${data.selectedYear}`}
			pacing={data.pacing}
			paceLabel={data.paceLabel}
			neededLabel={data.neededLabel}
			bodyweightPacing={data.bodyweightPacing}
			year={data.selectedYear}
			{sportName}
			heading="h1"
		/>

		<GroupBests
			cohortLabel={data.cohortLabel}
			groupName={data.groupName}
			meterComparisons={data.meterComparisons}
			repComparisons={data.repComparisons}
			hasBodyweightComparison={data.hasBodyweightComparison}
		/>

		<ProgressChart
			meterMonthly={data.meterMonthly}
			meterWeekly={data.meterWeekly}
			repMonthly={data.repMonthly}
			repWeekly={data.repWeekly}
			hasBodyweightComparison={data.hasBodyweightComparison}
		/>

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
						<div class="entry-card" class:bundle-entry={item.label === '5/10/15 Bundle'}>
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

	.panel {
		background: white;
		border: 2px solid #002868;
		border-radius: 0.55rem;
		padding: 0.75rem 0.8rem;
		margin-bottom: 0.75rem;
	}

	.entry-card {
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

	.entry-time {
		color: #5b6b88;
		font-size: 0.75rem;
	}

	.filter-row {
		display: flex;
		flex-wrap: wrap;
		gap: 0.35rem;
	}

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

	.filter-pill.active {
		background: #002868;
		color: white;
	}

	.entry-list {
		display: grid;
		gap: 0.55rem;
		margin-top: 0.65rem;
	}

	.entry-card {
		background: #f8fbff;
		border: 1px solid #e0e8f5;
		border-radius: 0.45rem;
		padding: 0.55rem 0.65rem;
	}

	.entry-date,
	.entry-amount {
		font-weight: 700;
		color: #002868;
	}

	.entry-amount {
		text-align: right;
		max-width: 62%;
	}

	.bundle-entry {
		flex-direction: column;
		align-items: stretch;
		gap: 0.2rem;
	}

	.bundle-entry .entry-amount {
		max-width: none;
		text-align: left;
		font-size: 0.92rem;
		line-height: 1.35;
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

	:global([data-theme='dark']) .panel,
	:global([data-theme='dark']) .entry-card {
		background: #1e2749;
		border-color: #4a5d8a;
	}

	:global([data-theme='dark']) h1,
	:global([data-theme='dark']) h2,
	:global([data-theme='dark']) .back-link,
	:global([data-theme='dark']) .entry-date,
	:global([data-theme='dark']) .entry-amount,
	:global([data-theme='dark']) .year-select,
	:global([data-theme='dark']) .no-entries {
		color: #e0e8f5;
	}

	:global([data-theme='dark']) .filter-pill,
	:global([data-theme='dark']) .show-more,
	:global([data-theme='dark']) .year-select select {
		background: #2a3a5a;
		border-color: #4a5d8a;
		color: #e0e8f5;
	}

	:global([data-theme='dark']) .filter-pill.active {
		background: #4a6cb3;
	}
</style>
