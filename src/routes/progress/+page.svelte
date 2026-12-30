<script lang="ts">
	import { invalidateAll } from '$app/navigation';
	import { untrack } from 'svelte';
	import type { PageData } from './$types';
	import { formatEasternDateTime, getEasternTime } from '$lib/timezone';
	import CompactSummary from '$lib/components/CompactSummary.svelte';
	import GroupBests from '$lib/components/GroupBests.svelte';
	import ProgressChart from '$lib/components/ProgressChart.svelte';
	import BodyweightGoals from '$lib/components/BodyweightGoals.svelte';
	import {
		activityLabel,
		dailyGoalForGoal,
		formatBundleBreakdown,
		formatBundleRecentLabel,
		groupBodyweightEntriesForRecent,
		type BodyweightActivity
	} from '$lib/bodyweight';

	let { data }: { data: PageData } = $props();

	const MILES_TO_METERS = 1609.34;
	const ACTIVITY_STORAGE_KEY = 'progress-log-activity';

	type LogActivity = 'meters' | 'bundle' | BodyweightActivity;
	type RecentFilter = 'all' | 'meters' | BodyweightActivity;

	type RecentItem = {
		key: string;
		kind: 'meters' | 'bodyweight' | 'bundle';
		id: number;
		activityKey: LogActivity;
		activityLabel: string;
		amountLabel: string;
		meters?: number;
		reps?: number;
		sets?: number;
		activity?: BodyweightActivity;
		bundleId?: string | null;
		entry_date: string;
		entry_time: string | null;
		entry_timestamp: string | null;
		created_at: string;
	};

	let selectedActivity = $state<LogActivity>('meters');
	let unit = $state<'meters' | 'miles'>('meters');
	let meters = $state('');
	let miles = $state('');
	let reps = $state('');
	let sets = $state('1');
	let date = $state(untrack(() => data.today));
	let time = $state(getEasternTime());
	let showWhen = $state(false);
	let whenCustomized = $state(false);
	let sport = $state(untrack(() => data.user?.sport || 'Other'));
	let logError = $state('');
	let logSuccess = $state('');
	let saving = $state(false);
	let recentFilter = $state<RecentFilter>('all');
	let showAllRecent = $state(false);
	const RECENT_PREVIEW_COUNT = 5;

	let editingKey = $state<string | null>(null);
	let editMeters = $state('');
	let editMiles = $state('');
	let editReps = $state('');
	let editSets = $state('');
	let editDate = $state('');
	let editTime = $state('');
	let editUnit = $state<'meters' | 'miles'>('meters');
	let editActivity = $state<BodyweightActivity | ''>('');

	const today = $derived(data.today);
	const sportName = $derived(displaySport(sport || data.user.sport));
	const showBundle = $derived(data.bundleOptedIn);
	const selectedGoal = $derived(
		selectedActivity === 'meters' || selectedActivity === 'bundle'
			? undefined
			: data.goals.find((goal) => goal.activity === selectedActivity)
	);
	const dailyGoal = $derived(selectedGoal ? dailyGoalForGoal(selectedGoal, data.currentYear) : 0);
	const bundleSets = $derived(currentSets());
	const bundleBreakdown = $derived(bundleSets > 0 ? formatBundleBreakdown(bundleSets) : '');
	const whenLabel = $derived(
		whenCustomized ? `${date === today ? 'Today' : formatShortDate(date)} · ${formatClock(time)}` : 'Today · Now'
	);
	const recentItems = $derived(buildRecentItems(recentFilter === 'all'));
	const filteredRecent = $derived(
		recentFilter === 'all' ? recentItems : recentItems.filter((item) => item.activityKey === recentFilter)
	);
	const visibleRecent = $derived(showAllRecent ? filteredRecent : filteredRecent.slice(0, RECENT_PREVIEW_COUNT));
	const showActivitySelector = $derived(data.goals.length > 0 || data.bundleOptedIn);
	const showRecentFilters = $derived(data.goals.length > 0);

	$effect(() => {
		const stored = readStoredActivity();
		if (
			stored &&
			(stored === 'meters' ||
				(stored === 'bundle' && data.bundleOptedIn) ||
				data.goals.some((goal) => goal.activity === stored))
		) {
			selectedActivity = stored;
		} else {
			selectedActivity = 'meters';
		}
	});

	function displaySport(value: string): string {
		return value === 'Run_Walk_int' ? 'Run/Walk' : value;
	}

	function formatShortDate(isoDate: string): string {
		const [year, month, day] = isoDate.split('-');
		return `${month}/${day}/${year}`;
	}

	function formatClock(value: string): string {
		const [hours, minutes] = value.split(':').map(Number);
		if (Number.isNaN(hours) || Number.isNaN(minutes)) return value;
		const suffix = hours >= 12 ? 'PM' : 'AM';
		const hour12 = hours % 12 || 12;
		return `${hour12}:${String(minutes).padStart(2, '0')} ${suffix}`;
	}

	function readStoredActivity(): LogActivity | null {
		if (typeof sessionStorage === 'undefined') return null;
		const stored = sessionStorage.getItem(ACTIVITY_STORAGE_KEY);
		if (
			stored === 'meters' ||
			stored === 'bundle' ||
			stored === 'pullups' ||
			stored === 'pushups' ||
			stored === 'squats' ||
			stored === 'burpees'
		) {
			return stored;
		}
		return null;
	}

	function selectActivity(activity: LogActivity) {
		selectedActivity = activity;
		logError = '';
		if (activity === 'bundle' && currentSets() <= 0) {
			sets = '1';
		}
		if (typeof sessionStorage !== 'undefined') {
			sessionStorage.setItem(ACTIVITY_STORAGE_KEY, activity);
		}
	}

	function handleMetersInput() {
		if (meters) {
			const metersValue = parseFloat(meters);
			if (!isNaN(metersValue) && metersValue > 0) {
				miles = (metersValue / MILES_TO_METERS).toFixed(2);
			}
		} else {
			miles = '';
		}
	}

	function handleMilesInput() {
		if (miles) {
			const milesValue = parseFloat(miles);
			if (!isNaN(milesValue) && milesValue > 0) {
				meters = (milesValue * MILES_TO_METERS).toFixed(2);
			}
		} else {
			meters = '';
		}
	}

	function currentReps(): number {
		const value = Math.round(Number(reps));
		return Number.isFinite(value) && value > 0 ? value : 0;
	}

	function fillOrAddDailyGoal() {
		const current = currentReps();
		reps = String(current > 0 ? current + dailyGoal : dailyGoal);
	}

	function addReps(amount: number) {
		reps = String(currentReps() + amount);
	}

	function currentSets(): number {
		const value = Math.round(Number(sets));
		return Number.isFinite(value) && value > 0 ? value : 0;
	}

	function addSets(amount: number) {
		const next = currentSets() + amount;
		sets = String(next > 0 ? next : amount);
	}

	function resetWhen() {
		date = data.today;
		time = getEasternTime();
		showWhen = false;
		whenCustomized = false;
	}

	function markWhenChanged() {
		whenCustomized = date !== data.today || time !== getEasternTime();
	}

	function buildRecentItems(groupBundles: boolean): RecentItem[] {
		const meterItems: RecentItem[] = data.entries.map((entry) => ({
			key: `meters-${entry.id}`,
			kind: 'meters',
			id: entry.id,
			activityKey: 'meters',
			activityLabel: sportName,
			amountLabel: `${entry.meters.toLocaleString()}m`,
			meters: entry.meters,
			entry_date: entry.entry_date,
			entry_time: entry.entry_time,
			entry_timestamp: entry.entry_timestamp,
			created_at: entry.created_at
		}));
		const bodyItems: RecentItem[] = groupBodyweightEntriesForRecent(data.bodyweightEntries, groupBundles).map(
			(grouped) => {
				if (grouped.kind === 'bundle') {
					const entry = grouped.representative;
					return {
						key: `bundle-${grouped.bundleId}`,
						kind: 'bundle' as const,
						id: entry.id,
						activityKey: 'bundle' as const,
						activityLabel: '5/10/15 Bundle',
						amountLabel: formatBundleRecentLabel(grouped.sets),
						sets: grouped.sets,
						bundleId: grouped.bundleId,
						entry_date: entry.entry_date,
						entry_time: entry.entry_time,
						entry_timestamp: entry.entry_timestamp,
						created_at: entry.created_at
					};
				}
				const entry = grouped.entry;
				return {
					key: `bodyweight-${entry.id}`,
					kind: 'bodyweight' as const,
					id: entry.id,
					activityKey: entry.activity,
					activityLabel: activityLabel(entry.activity),
					amountLabel: `${entry.reps.toLocaleString()} reps`,
					reps: entry.reps,
					activity: entry.activity,
					bundleId: entry.bundle_id,
					entry_date: entry.entry_date,
					entry_time: entry.entry_time,
					entry_timestamp: entry.entry_timestamp,
					created_at: entry.created_at
				};
			}
		);
		return [...meterItems, ...bodyItems].sort((a, b) => recentSortValue(b) - recentSortValue(a));
	}

	function recentSortValue(item: RecentItem): number {
		if (item.entry_timestamp) return new Date(item.entry_timestamp).getTime();
		if (item.created_at) return new Date(item.created_at).getTime();
		return new Date(`${item.entry_date}T${item.entry_time || '12:00'}:00`).getTime();
	}

	function displayWhen(item: RecentItem): { date: string; time: string } {
		return item.entry_timestamp
			? formatEasternDateTime(item.entry_timestamp)
			: { date: item.entry_date, time: item.entry_time || '—' };
	}

	async function submitLog() {
		logError = '';
		logSuccess = '';
		saving = true;
		try {
			if (selectedActivity === 'meters') {
				const metersValue = Math.round(parseFloat(meters));
				if (!metersValue || metersValue <= 0) {
					logError = 'Please enter a valid number of meters (minimum 1)';
					return;
				}
				const res = await fetch('/api/entries', {
					method: 'POST',
					headers: { 'Content-Type': 'application/json' },
					body: JSON.stringify({
						meters: metersValue,
						date,
						time,
						sport: data.isFirstEntryOfYear ? sport : undefined
					})
				});
				const result = await res.json();
				if (!res.ok) {
					logError = result.error || 'Failed to save progress';
					return;
				}
				meters = '';
				miles = '';
				logSuccess = `${metersValue.toLocaleString()}m logged.`;
			} else if (selectedActivity === 'bundle') {
				const setsValue = currentSets();
				if (!setsValue) {
					logError = 'Please enter a valid number of sets (minimum 1)';
					return;
				}
				const res = await fetch('/api/bodyweight/entries', {
					method: 'POST',
					headers: { 'Content-Type': 'application/json' },
					body: JSON.stringify({
						bundleSets: setsValue,
						date,
						time
					})
				});
				const result = await res.json();
				if (!res.ok) {
					logError = result.error || 'Failed to log bundle';
					return;
				}
				sets = '1';
				logSuccess = `${formatBundleBreakdown(setsValue)} logged.`;
			} else {
				const repsValue = Math.round(Number(reps));
				if (!repsValue || repsValue <= 0) {
					logError = 'Please enter a valid number of reps (minimum 1)';
					return;
				}
				const res = await fetch('/api/bodyweight/entries', {
					method: 'POST',
					headers: { 'Content-Type': 'application/json' },
					body: JSON.stringify({
						activity: selectedActivity,
						reps: repsValue,
						date,
						time
					})
				});
				const result = await res.json();
				if (!res.ok) {
					logError = result.error || 'Failed to log reps';
					return;
				}
				reps = '';
				logSuccess = `${repsValue.toLocaleString()} ${activityLabel(selectedActivity).toLowerCase()} logged.`;
			}
			resetWhen();
			await invalidateAll();
			setTimeout(() => {
				logSuccess = '';
			}, 2500);
		} catch {
			logError = 'An error occurred. Please try again.';
		} finally {
			saving = false;
		}
	}

	function startEdit(item: RecentItem) {
		editingKey = item.key;
		const displayTime = displayWhen(item);
		editDate = displayTime.date;
		editTime = displayTime.time === '—' ? '12:00' : displayTime.time;
		if (item.kind === 'meters') {
			editMeters = String(item.meters ?? '');
			editMiles = ((item.meters ?? 0) / MILES_TO_METERS).toFixed(2);
			editUnit = 'meters';
		} else if (item.kind === 'bundle') {
			editSets = String(item.sets ?? 1);
		} else {
			editReps = String(item.reps ?? '');
			editActivity = item.activity ?? '';
		}
	}

	function cancelEdit() {
		editingKey = null;
	}

	function handleEditMetersInput() {
		if (editMeters) {
			const metersValue = parseFloat(editMeters);
			if (!isNaN(metersValue) && metersValue > 0) {
				editMiles = (metersValue / MILES_TO_METERS).toFixed(2);
			}
		} else {
			editMiles = '';
		}
	}

	function handleEditMilesInput() {
		if (editMiles) {
			const milesValue = parseFloat(editMiles);
			if (!isNaN(milesValue) && milesValue > 0) {
				editMeters = (milesValue * MILES_TO_METERS).toFixed(2);
			}
		} else {
			editMeters = '';
		}
	}

	async function saveEdit(item: RecentItem) {
		try {
			if (item.kind === 'meters') {
				const res = await fetch(`/api/entries/${item.id}`, {
					method: 'PUT',
					headers: { 'Content-Type': 'application/json' },
					body: JSON.stringify({
						meters: Math.round(parseFloat(editMeters)),
						date: editDate,
						time: editTime
					})
				});
				const result = await res.json();
				if (!res.ok) {
					alert(result.error || 'Failed to update entry');
					return;
				}
			} else if (item.kind === 'bundle') {
				const res = await fetch(`/api/bodyweight/entries/${item.id}`, {
					method: 'PUT',
					headers: { 'Content-Type': 'application/json' },
					body: JSON.stringify({
						bundleSets: Number(editSets),
						date: editDate,
						time: editTime
					})
				});
				const result = await res.json();
				if (!res.ok) {
					alert(result.error || 'Failed to update bundle');
					return;
				}
			} else {
				if (!editActivity) return;
				const res = await fetch(`/api/bodyweight/entries/${item.id}`, {
					method: 'PUT',
					headers: { 'Content-Type': 'application/json' },
					body: JSON.stringify({
						activity: editActivity,
						reps: Number(editReps),
						date: editDate,
						time: editTime
					})
				});
				const result = await res.json();
				if (!res.ok) {
					alert(result.error || 'Failed to update entry');
					return;
				}
			}
			editingKey = null;
			await invalidateAll();
		} catch {
			alert('An error occurred. Please try again.');
		}
	}

	async function deleteItem(item: RecentItem) {
		const confirmMessage =
			item.kind === 'bundle' || item.bundleId
				? 'Delete this 5/10/15 bundle? This removes the pull-ups, push-ups, and body squats logged together.'
				: 'Are you sure you want to delete this entry?';
		if (!confirm(confirmMessage)) return;
		try {
			const url = item.kind === 'meters' ? `/api/entries/${item.id}` : `/api/bodyweight/entries/${item.id}`;
			const res = await fetch(url, { method: 'DELETE' });
			const result = await res.json();
			if (!res.ok) {
				alert(result.error || 'Failed to delete entry');
				return;
			}
			if (editingKey === item.key) editingKey = null;
			await invalidateAll();
		} catch {
			alert('An error occurred. Please try again.');
		}
	}
</script>

<div class="container">
	<h1>Log Activity</h1>
	<p class="welcome">Welcome, {data.user.name}!</p>
	<p class="sport">{sportName} · {data.currentYear}</p>
	{#if data.awaitingGroup}
		<div class="notice">
			An admin still needs to assign you to a group. You can keep logging progress in the meantime.
		</div>
	{/if}

	<section class="log-card">
		<h2>Log Activity</h2>

		{#if showActivitySelector}
			<div
				class="activity-selector"
				class:segmented={data.goals.length === 1}
				class:pills={data.goals.length > 1}
				role="tablist"
				aria-label="Activity to log"
			>
				<button
					type="button"
					class="activity-pill"
					class:active={selectedActivity === 'meters'}
					role="tab"
					aria-selected={selectedActivity === 'meters'}
					onclick={() => selectActivity('meters')}
				>
					{sportName}
				</button>
				{#if showBundle}
					<button
						type="button"
						class="activity-pill"
						class:active={selectedActivity === 'bundle'}
						role="tab"
						aria-selected={selectedActivity === 'bundle'}
						onclick={() => selectActivity('bundle')}
					>
						5/10/15 Bundle
					</button>
				{/if}
				{#each data.goals as goal}
					<button
						type="button"
						class="activity-pill"
						class:active={selectedActivity === goal.activity}
						role="tab"
						aria-selected={selectedActivity === goal.activity}
						onclick={() => selectActivity(goal.activity)}
					>
						{activityLabel(goal.activity)}
					</button>
				{/each}
			</div>
		{/if}

		{#if selectedActivity === 'meters'}
			<div class="amount-row">
				<label class="sr-only" for="distance">Distance</label>
				{#if unit === 'meters'}
					<input
						id="distance"
						class="amount-input"
						type="text"
						inputmode="decimal"
						autocomplete="off"
						bind:value={meters}
						oninput={handleMetersInput}
						placeholder="Meters"
					/>
				{:else}
					<input
						id="distance"
						class="amount-input"
						type="text"
						inputmode="decimal"
						autocomplete="off"
						bind:value={miles}
						oninput={handleMilesInput}
						placeholder="Miles"
					/>
				{/if}
				<div class="unit-toggle" role="group" aria-label="Distance unit">
					<button type="button" class:active={unit === 'meters'} onclick={() => (unit = 'meters')}>Meters</button>
					<button type="button" class:active={unit === 'miles'} onclick={() => (unit = 'miles')}>Miles</button>
				</div>
			</div>
			{#if unit === 'meters' && meters}
				<p class="conversion-hint">≈ {parseFloat(miles || '0').toLocaleString(undefined, { maximumFractionDigits: 2 })} miles</p>
			{:else if unit === 'miles' && miles}
				<p class="conversion-hint">≈ {parseFloat(meters || '0').toLocaleString(undefined, { maximumFractionDigits: 0 })} meters</p>
			{/if}
		{:else if selectedActivity === 'bundle'}
			<div class="amount-row">
				<label class="sr-only" for="sets">Sets</label>
				<input
					id="sets"
					class="amount-input"
					type="text"
					inputmode="numeric"
					autocomplete="off"
					bind:value={sets}
					placeholder="Sets"
				/>
			</div>
			<div class="chip-row" aria-label="Quick bundle sets">
				<button type="button" class="chip" onclick={() => addSets(1)}>+1 set (5/10/15)</button>
				<button type="button" class="chip" onclick={() => addSets(2)}>+2 sets</button>
				<button type="button" class="chip" onclick={() => addSets(5)}>+5 sets</button>
			</div>
			{#if bundleBreakdown}
				<p class="conversion-hint">{bundleBreakdown}</p>
			{/if}
		{:else}
			<div class="amount-row">
				<label class="sr-only" for="reps">Reps</label>
				<input
					id="reps"
					class="amount-input"
					type="text"
					inputmode="numeric"
					autocomplete="off"
					bind:value={reps}
					placeholder="Reps"
				/>
			</div>
			<div class="chip-row" aria-label="Quick rep amounts">
				<button type="button" class="chip" onclick={fillOrAddDailyGoal}>{dailyGoal} · Daily goal</button>
				<button type="button" class="chip" onclick={() => addReps(5)}>+5</button>
				<button type="button" class="chip" onclick={() => addReps(10)}>+10</button>
				<button type="button" class="chip" onclick={() => addReps(15)}>+15</button>
			</div>
		{/if}

		<button type="button" class="when-toggle" onclick={() => (showWhen = !showWhen)}>
			{#if showWhen}
				Hide date/time · {whenLabel}
			{:else}
				Logging for {whenLabel} · Change date/time
			{/if}
		</button>
		{#if showWhen}
			<div class="when-fields">
				<div class="form-group">
					<label for="date">Date</label>
					<input type="date" id="date" bind:value={date} onchange={markWhenChanged} />
				</div>
				<div class="form-group">
					<label for="time">Time (Eastern Time)</label>
					<input type="time" id="time" bind:value={time} onchange={markWhenChanged} />
				</div>
			</div>
		{/if}

		{#if data.isFirstEntryOfYear && selectedActivity === 'meters'}
			<div class="form-group sport-change-notice">
				<div class="sport-notice">
					This is your first meter entry for {data.currentYear}. You can change your sport for this year.
				</div>
				<label for="sport">Sport</label>
				<select id="sport" bind:value={sport}>
					<option value="Cycling">Cycling</option>
					<option value="Rowing">Rowing</option>
					<option value="Rucking">Rucking</option>
					<option value="Running">Running</option>
					<option value="Run_Walk_int">Run/Walk intervals</option>
					<option value="Skiing">Skiing</option>
					<option value="Swimming">Swimming</option>
					<option value="Other">Other</option>
				</select>
			</div>
		{/if}

		{#if logError}<div class="error">{logError}</div>{/if}
		{#if logSuccess}<div class="success">{logSuccess}</div>{/if}

		<button type="button" class="btn btn-primary" onclick={submitLog} disabled={saving}>
			{saving
				? 'Saving...'
				: selectedActivity === 'meters'
					? `Log ${sportName}`
					: selectedActivity === 'bundle'
						? 'Log 5/10/15 Bundle'
						: `Log ${activityLabel(selectedActivity)}`}
		</button>
	</section>

	{#if data.isFirstEntryOfYear}
		<section class="log-card secondary-card">
			<h2>Optional bodyweight challenges ({data.currentYear})</h2>
			<p class="hint">You can keep or change your sport above, and choose optional bodyweight challenges, including the 5/10/15 Bundle, with your first entry of the year. After that, change them in User Preferences.</p>
			<BodyweightGoals
				year={data.currentYear}
				goals={data.goals}
				bundleCommitment={data.bundleCommitment
					? {
							pullups: data.bundleCommitment.pullups_target,
							pushups: data.bundleCommitment.pushups_target,
							squats: data.bundleCommitment.squats_target
						}
					: null}
			/>
		</section>
	{:else if data.goals.length === 0}
		<p class="hint center">Optional bodyweight challenges can be added in <a href="/profile">User Preferences</a>.</p>
	{/if}

	<CompactSummary
		title={data.user.name}
		meta={`${data.groupName ?? 'Public'} · ${sportName} · ${data.currentYear}`}
		pacing={data.pacing}
		paceLabel={data.paceLabel}
		neededLabel={data.neededLabel}
		bodyweightPacing={data.bodyweightPacing}
		year={data.currentYear}
		{sportName}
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

	<section class="recent-section">
		<h2>Recent Activity</h2>
		{#if showRecentFilters}
			<div class="filter-row" role="tablist" aria-label="Filter recent activity">
				<button type="button" class="filter-pill" class:active={recentFilter === 'all'} onclick={() => { recentFilter = 'all'; showAllRecent = false; }}>All</button>
				<button type="button" class="filter-pill" class:active={recentFilter === 'meters'} onclick={() => { recentFilter = 'meters'; showAllRecent = false; }}>{sportName}</button>
				{#each data.goals as goal}
					<button
						type="button"
						class="filter-pill"
						class:active={recentFilter === goal.activity}
						onclick={() => { recentFilter = goal.activity; showAllRecent = false; }}
					>
						{activityLabel(goal.activity)}
					</button>
				{/each}
			</div>
		{/if}

		{#if filteredRecent.length > 0}
			<div class="entry-list">
				{#each visibleRecent as item}
					{@const displayTime = displayWhen(item)}
					{#if editingKey === item.key}
						<div class="entry-card editing">
							{@render editForm(item)}
						</div>
					{:else}
						<div class="entry-card" class:bundle-entry={item.kind === 'bundle'}>
							<div class="entry-card-main">
								<div>
									<div class="entry-date">{formatShortDate(displayTime.date)}</div>
									<div class="entry-time">{displayTime.time} ET · {item.activityLabel}</div>
								</div>
								<div class="entry-amount">{item.amountLabel}</div>
							</div>
							<div class="entry-actions">
								<button type="button" onclick={() => startEdit(item)} class="btn-edit">Edit</button>
								<button type="button" onclick={() => deleteItem(item)} class="btn-delete">Delete</button>
							</div>
						</div>
					{/if}
				{/each}
			</div>
		{:else}
			<p class="no-entries">No entries yet. Log your first activity above.</p>
		{/if}
		{#if filteredRecent.length > RECENT_PREVIEW_COUNT}
			<button type="button" class="show-more" onclick={() => (showAllRecent = !showAllRecent)}>
				{showAllRecent ? 'Show fewer entries' : `Show all ${filteredRecent.length} entries`}
			</button>
		{/if}
	</section>

	<div class="actions">
		<a href="/" class="btn btn-secondary">Home</a>
	</div>
</div>

{#snippet editForm(item: RecentItem)}
	<div class="edit-form">
		<h3>Edit {item.activityLabel}</h3>
		{#if item.kind === 'meters'}
			<div class="amount-row">
				{#if editUnit === 'meters'}
					<input
						class="amount-input"
						type="text"
						inputmode="decimal"
						bind:value={editMeters}
						oninput={handleEditMetersInput}
					/>
				{:else}
					<input
						class="amount-input"
						type="text"
						inputmode="decimal"
						bind:value={editMiles}
						oninput={handleEditMilesInput}
					/>
				{/if}
				<div class="unit-toggle">
					<button type="button" class:active={editUnit === 'meters'} onclick={() => (editUnit = 'meters')}>Meters</button>
					<button type="button" class:active={editUnit === 'miles'} onclick={() => (editUnit = 'miles')}>Miles</button>
				</div>
			</div>
		{:else if item.kind === 'bundle'}
			<div class="form-group">
				<label for="edit-sets-{item.id}">Sets</label>
				<input id="edit-sets-{item.id}" class="amount-input" type="text" inputmode="numeric" bind:value={editSets} />
			</div>
			{#if Number(editSets) > 0}
				<p class="conversion-hint">{formatBundleBreakdown(Math.round(Number(editSets)))}</p>
			{/if}
		{:else}
			<div class="form-group">
				<label for="edit-activity-{item.id}">Activity</label>
				<select id="edit-activity-{item.id}" bind:value={editActivity}>
					{#each data.goals as goal}
						<option value={goal.activity}>{activityLabel(goal.activity)}</option>
					{/each}
				</select>
			</div>
			<div class="form-group">
				<label for="edit-reps-{item.id}">Reps</label>
				<input id="edit-reps-{item.id}" class="amount-input" type="text" inputmode="numeric" bind:value={editReps} />
			</div>
		{/if}
		<div class="when-fields">
			<div class="form-group">
				<label for="edit-date-{item.id}">Date</label>
				<input type="date" id="edit-date-{item.id}" bind:value={editDate} />
			</div>
			<div class="form-group">
				<label for="edit-time-{item.id}">Time (Eastern Time)</label>
				<input type="time" id="edit-time-{item.id}" bind:value={editTime} />
			</div>
		</div>
		<div class="edit-actions">
			<button type="button" onclick={() => saveEdit(item)} class="btn btn-primary">Save</button>
			<button type="button" onclick={cancelEdit} class="btn btn-secondary">Cancel</button>
		</div>
	</div>
{/snippet}

<style>
	.container {
		max-width: 760px;
		margin: 0 auto;
		padding: 0.75rem 0.7rem 1.5rem;
	}

	h1 {
		text-align: center;
		font-size: 1.55rem;
		margin-bottom: 0.25rem;
		color: #002868;
		font-weight: 700;
	}

	.welcome,
	.sport,
	.hint {
		text-align: center;
		margin-bottom: 0.35rem;
	}

	.welcome {
		color: #002868;
		font-weight: 500;
	}

	.sport {
		color: #B22234;
		font-weight: 500;
		font-size: 0.9rem;
		margin-bottom: 0.85rem;
	}

	.hint {
		color: #555;
		font-size: 0.9rem;
		margin: 0 0 1rem;
		text-align: left;
	}

	.hint.center {
		text-align: center;
		margin-bottom: 1rem;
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

	.log-card,
	.recent-section {
		background: white;
		padding: 1rem;
		border-radius: 0.75rem;
		box-shadow: 0 4px 12px rgba(0, 40, 104, 0.16);
		margin-bottom: 1rem;
		border: 2px solid #002868;
	}

	.recent-section {
		border-radius: 0.55rem;
		padding: 0.75rem 0.8rem;
		margin-bottom: 0.75rem;
		box-shadow: none;
	}

	.secondary-card {
		border-width: 1px;
	}

	h2 {
		font-size: 1.2rem;
		margin: 0 0 0.85rem;
		color: #002868;
		font-weight: 700;
	}

	.recent-section h2 {
		font-size: 1rem;
		margin: 0;
	}

	.activity-selector {
		display: flex;
		gap: 0.5rem;
		margin-bottom: 0.9rem;
	}

	.activity-selector.segmented .activity-pill {
		flex: 1;
	}

	.activity-selector.pills {
		flex-wrap: wrap;
	}

	.activity-pill,
	.filter-pill,
	.chip,
	.unit-toggle button,
	.when-toggle,
	.btn,
	.btn-edit,
	.btn-delete {
		min-height: 44px;
		font-size: 1rem;
	}

	.activity-pill,
	.chip {
		border: 2px solid #002868;
		background: #f4f7fc;
		color: #002868;
		border-radius: 999px;
		padding: 0.55rem 0.9rem;
		font-weight: 600;
		cursor: pointer;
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
		min-height: 36px;
	}

	.activity-pill.active,
	.filter-pill.active,
	.unit-toggle button.active {
		background: #002868;
		color: white;
	}

	.amount-row {
		display: flex;
		gap: 0.5rem;
		align-items: stretch;
		margin-bottom: 0.5rem;
	}

	.amount-input,
	input,
	select {
		width: 100%;
		min-height: 48px;
		padding: 0.75rem;
		font-size: 16px;
		border: 1px solid #c5d0e6;
		border-radius: 0.6rem;
		box-sizing: border-box;
	}

	.amount-input {
		flex: 1;
		font-size: 1.25rem;
		font-weight: 600;
	}

	.unit-toggle {
		display: flex;
		border: 2px solid #002868;
		border-radius: 0.6rem;
		overflow: hidden;
		flex-shrink: 0;
	}

	.unit-toggle button {
		border: none;
		background: white;
		color: #002868;
		padding: 0 0.75rem;
		font-weight: 600;
		cursor: pointer;
	}

	.chip-row {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
		margin: 0.35rem 0 0.85rem;
	}

	.filter-row {
		display: flex;
		flex-wrap: wrap;
		gap: 0.35rem;
		margin: 0.65rem 0 0;
	}

	.when-toggle {
		width: 100%;
		margin: 0.35rem 0 0.85rem;
		border: 1px dashed #8aa0c8;
		background: #f7f9fd;
		color: #002868;
		border-radius: 0.6rem;
		padding: 0.7rem 0.85rem;
		font-weight: 600;
		cursor: pointer;
		text-align: left;
	}

	.when-fields {
		display: grid;
		grid-template-columns: 1fr;
		gap: 0.75rem;
		margin-bottom: 0.85rem;
	}

	.form-group {
		margin-bottom: 0.85rem;
	}

	label {
		display: block;
		margin-bottom: 0.4rem;
		font-weight: 500;
		color: #002868;
	}

	.sr-only {
		position: absolute;
		width: 1px;
		height: 1px;
		padding: 0;
		margin: -1px;
		overflow: hidden;
		clip: rect(0, 0, 0, 0);
		border: 0;
	}

	.conversion-hint {
		margin: 0 0 0.75rem;
		font-size: 0.875rem;
		color: #002868;
		font-style: italic;
	}

	.sport-change-notice {
		background: #fff3cd;
		border: 2px solid #ffc107;
		border-radius: 0.5rem;
		padding: 0.85rem;
	}

	.sport-notice {
		background: #ffc107;
		color: #856404;
		padding: 0.7rem;
		border-radius: 0.5rem;
		margin-bottom: 0.75rem;
		font-weight: 600;
		text-align: center;
	}

	.error,
	.success {
		padding: 0.75rem;
		border-radius: 0.5rem;
		margin-bottom: 0.85rem;
	}

	.error {
		background-color: #ffebee;
		color: #c62828;
	}

	.success {
		background-color: #e8f5e9;
		color: #2e7d32;
	}

	.btn {
		padding: 0.75rem 1.5rem;
		border: none;
		border-radius: 0.6rem;
		cursor: pointer;
		text-decoration: none;
		display: inline-block;
		font-weight: 600;
	}

	.btn-primary {
		background: linear-gradient(135deg, #002868 0%, #1a4a8a 100%);
		color: white;
		width: 100%;
		border: 2px solid #B22234;
	}

	.btn-primary:disabled {
		opacity: 0.7;
		cursor: wait;
	}

	.btn-secondary {
		background: linear-gradient(135deg, #B22234 0%, #d32f2f 100%);
		color: white;
		border: 2px solid #002868;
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

	.entry-card-main {
		display: flex;
		justify-content: space-between;
		align-items: baseline;
		gap: 0.6rem;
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

	.bundle-entry .entry-card-main {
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

	.entry-time {
		font-size: 0.75rem;
		color: #5b6b88;
	}

	.entry-actions,
	.edit-actions {
		display: flex;
		gap: 0.5rem;
		margin-top: 0.45rem;
	}

	.btn-edit,
	.btn-delete {
		padding: 0.45rem 0.9rem;
		border: none;
		border-radius: 0.4rem;
		cursor: pointer;
		font-weight: 600;
		flex: 1;
	}

	.show-more {
		width: 100%;
		margin-top: 0.6rem;
		border-radius: 0.45rem;
	}

	.btn-edit {
		background-color: #002868;
		color: white;
	}

	.btn-delete {
		background-color: #B22234;
		color: white;
	}

	.no-entries {
		text-align: center;
		color: #002868;
		padding: 1.25rem 0.5rem;
	}

	.edit-form h3 {
		margin: 0 0 0.85rem;
		color: #002868;
	}

	.edit-actions .btn {
		width: auto;
		flex: 1;
	}

	.actions {
		display: flex;
		justify-content: center;
	}

	@media (min-width: 768px) {
		.container {
			padding: 2rem;
		}

		h1 {
			font-size: 2.2rem;
		}

		.log-card {
			padding: 1.5rem;
			margin-bottom: 1.5rem;
		}

		.when-fields {
			grid-template-columns: 1fr 1fr;
		}

		.btn-edit,
		.btn-delete {
			flex: none;
		}
	}

	:global([data-theme='dark']) h1,
	:global([data-theme='dark']) .welcome,
	:global([data-theme='dark']) h2,
	:global([data-theme='dark']) label,
	:global([data-theme='dark']) .entry-date,
	:global([data-theme='dark']) .entry-amount,
	:global([data-theme='dark']) .edit-form h3,
	:global([data-theme='dark']) .no-entries {
		color: #e0e8f5;
	}

	:global([data-theme='dark']) .sport,
	:global([data-theme='dark']) .hint {
		color: #ffb3b3;
	}

	:global([data-theme='dark']) .hint {
		color: #a8b8d8;
	}

	:global([data-theme='dark']) .notice,
	:global([data-theme='dark']) .sport-change-notice {
		background: #3a2a1a;
		border-color: #ffc107;
		color: #ffe8a3;
	}

	:global([data-theme='dark']) .log-card,
	:global([data-theme='dark']) .recent-section {
		background: #1e2749;
		border-color: #4a5d8a;
	}

	:global([data-theme='dark']) .activity-pill,
	:global([data-theme='dark']) .filter-pill,
	:global([data-theme='dark']) .show-more,
	:global([data-theme='dark']) .chip,
	:global([data-theme='dark']) .when-toggle,
	:global([data-theme='dark']) .unit-toggle button {
		background: #2a3a5a;
		color: #e0e8f5;
		border-color: #4a5d8a;
	}

	:global([data-theme='dark']) .activity-pill.active,
	:global([data-theme='dark']) .filter-pill.active,
	:global([data-theme='dark']) .unit-toggle button.active {
		background: #4a6cb3;
		color: white;
	}

	:global([data-theme='dark']) .unit-toggle {
		border-color: #4a5d8a;
	}

	:global([data-theme='dark']) input,
	:global([data-theme='dark']) select,
	:global([data-theme='dark']) .amount-input {
		background-color: #2a3a5a;
		border-color: #4a5d8a;
		color: #e0e8f5;
	}

	:global([data-theme='dark']) .conversion-hint,
	:global([data-theme='dark']) .entry-time {
		color: #a0b4d0;
	}

	:global([data-theme='dark']) .entry-card {
		background: #2a3a5a;
		border-color: #4a5d8a;
		color: #e0e8f5;
	}

	:global([data-theme='dark']) .sport-notice {
		background: #ffc107;
		color: #000;
	}
</style>
