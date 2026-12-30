<script lang="ts">
	import { enhance } from '$app/forms';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();
</script>

<div class="container">
	<h1>Admin</h1>
	<p class="subtitle">Manage groups, public leaderboard visibility, and admin roles.</p>

	{#if form?.error}<div class="error">{form.error}</div>{/if}
	{#if form?.success}<div class="success">{form.success}</div>{/if}

	<section class="panel">
		<h2>Groups</h2>
		<form method="POST" action="?/createGroup" use:enhance class="inline-form">
			<input type="text" name="name" placeholder="New group name" required />
			<button type="submit" class="btn btn-primary">Create group</button>
		</form>

		{#if data.groups.length === 0}
			<p class="empty">No groups yet. Create one to start assigning users.</p>
		{:else}
			<div class="group-list">
				{#each data.groups as group}
					<div class="group-card">
						<form method="POST" action="?/renameGroup" use:enhance class="inline-form">
							<input type="hidden" name="id" value={group.id} />
							<input type="text" name="name" value={group.name} required />
							<button type="submit" class="btn btn-secondary">Rename</button>
						</form>
						<form method="POST" action="?/deleteGroup" use:enhance>
							<input type="hidden" name="id" value={group.id} />
							<button
								type="submit"
								class="btn btn-danger"
								onclick={(event) => {
									if (!confirm(`Delete group "${group.name}"? Members will become unassigned.`)) {
										event.preventDefault();
									}
								}}
							>
								Delete
							</button>
						</form>
					</div>
				{/each}
			</div>
		{/if}
	</section>

	<section class="panel">
		<h2>Users</h2>
		<div class="table-container">
			<table>
				<thead>
					<tr>
						<th>Name</th>
						<th>Email</th>
						<th>Group</th>
						<th>Public</th>
						<th>Admin</th>
					</tr>
				</thead>
				<tbody>
					{#each data.users as user}
						<tr>
							<td>
								<div class="user-name">{user.name}</div>
								<div class="user-sport">{user.sport}</div>
							</td>
							<td>{user.email}</td>
							<td>
								<form method="POST" action="?/assignUser" use:enhance>
									<input type="hidden" name="userId" value={user.id} />
									<select name="groupId" onchange={(event) => event.currentTarget.form?.requestSubmit()}>
										<option value="" selected={user.group_id == null}>Unassigned</option>
										{#each data.groups as group}
											<option value={group.id} selected={user.group_id === group.id}>{group.name}</option>
										{/each}
									</select>
								</form>
							</td>
							<td>
								<form method="POST" action="?/togglePublic" use:enhance>
									<input type="hidden" name="userId" value={user.id} />
									<input type="hidden" name="visible" value={user.show_on_public_leaderboard ? '0' : '1'} />
									<button type="submit" class="btn btn-small">
										{user.show_on_public_leaderboard ? 'Visible' : 'Hidden'}
									</button>
								</form>
							</td>
							<td>
								<form method="POST" action="?/setAdmin" use:enhance>
									<input type="hidden" name="userId" value={user.id} />
									<input type="hidden" name="isAdmin" value={user.is_admin ? '0' : '1'} />
									<button type="submit" class="btn btn-small">
										{user.is_admin ? 'Admin' : 'Make admin'}
									</button>
								</form>
							</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>

		<div class="card-container">
			{#each data.users as user}
				<div class="user-card">
					<div class="user-name">{user.name}</div>
					<div class="user-email">{user.email}</div>
					<form method="POST" action="?/assignUser" use:enhance class="stack">
						<input type="hidden" name="userId" value={user.id} />
						<label>
							Group
							<select name="groupId" onchange={(event) => event.currentTarget.form?.requestSubmit()}>
								<option value="" selected={user.group_id == null}>Unassigned</option>
								{#each data.groups as group}
									<option value={group.id} selected={user.group_id === group.id}>{group.name}</option>
								{/each}
							</select>
						</label>
					</form>
					<div class="card-actions">
						<form method="POST" action="?/togglePublic" use:enhance>
							<input type="hidden" name="userId" value={user.id} />
							<input type="hidden" name="visible" value={user.show_on_public_leaderboard ? '0' : '1'} />
							<button type="submit" class="btn btn-small">
								Public: {user.show_on_public_leaderboard ? 'Visible' : 'Hidden'}
							</button>
						</form>
						<form method="POST" action="?/setAdmin" use:enhance>
							<input type="hidden" name="userId" value={user.id} />
							<input type="hidden" name="isAdmin" value={user.is_admin ? '0' : '1'} />
							<button type="submit" class="btn btn-small">
								{user.is_admin ? 'Admin' : 'Make admin'}
							</button>
						</form>
					</div>
				</div>
			{/each}
		</div>
	</section>
</div>

<style>
	.container {
		max-width: 1100px;
		margin: 0 auto;
		padding: 1rem;
	}

	h1 {
		text-align: center;
		font-size: 2rem;
		color: #002868;
		margin-bottom: 0.4rem;
	}

	.subtitle {
		text-align: center;
		color: #B22234;
		margin-bottom: 1.5rem;
	}

	.panel {
		background: white;
		border: 2px solid #002868;
		border-radius: 0.5rem;
		padding: 1rem;
		margin-bottom: 1.5rem;
		box-shadow: 0 4px 12px rgba(0, 40, 104, 0.15);
	}

	h2 {
		color: #002868;
		margin-bottom: 1rem;
	}

	.inline-form,
	.group-card,
	.card-actions {
		display: flex;
		flex-wrap: wrap;
		gap: 0.6rem;
		align-items: center;
	}

	.group-card,
	.card-actions {
		width: 100%;
	}

	.panel > .inline-form {
		width: 100%;
	}

	.group-card .inline-form {
		flex: 1 1 16rem;
	}

	.group-list {
		display: grid;
		gap: 0.75rem;
		margin-top: 1rem;
	}

	.group-card,
	.user-card {
		background: #f9f9f9;
		border: 1px solid #e0e8f5;
		border-radius: 0.5rem;
		padding: 0.85rem;
	}

	input,
	select {
		padding: 0.6rem 0.75rem;
		border: 1px solid #ddd;
		border-radius: 0.5rem;
		font-size: 1rem;
		max-width: 100%;
		min-width: 0;
		box-sizing: border-box;
	}

	.inline-form input,
	.group-card input {
		flex: 1 1 auto;
		width: auto;
		min-width: 8rem;
	}

	.btn {
		padding: 0.55rem 0.9rem;
		border: none;
		border-radius: 0.45rem;
		cursor: pointer;
		font-weight: 600;
	}

	.btn-primary {
		background: #002868;
		color: white;
	}

	.btn-secondary {
		background: #1a4a8a;
		color: white;
	}

	.btn-danger {
		background: #B22234;
		color: white;
	}

	.btn-small {
		background: #002868;
		color: white;
	}

	.table-container {
		display: none;
		overflow-x: auto;
	}

	.card-container {
		display: grid;
		gap: 0.85rem;
	}

	table {
		width: 100%;
		border-collapse: collapse;
	}

	th,
	td {
		padding: 0.75rem;
		text-align: left;
		border-bottom: 1px solid #e0e8f5;
	}

	th {
		background: #002868;
		color: white;
	}

	.user-name {
		font-weight: 700;
		color: #002868;
	}

	.user-sport,
	.user-email,
	.empty {
		color: #666;
		font-size: 0.9rem;
	}

	.stack {
		display: grid;
		gap: 0.4rem;
		margin: 0.75rem 0;
	}

	.error,
	.success {
		padding: 0.75rem;
		border-radius: 0.5rem;
		margin-bottom: 1rem;
	}

	.error {
		background: #ffebee;
		color: #c62828;
	}

	.success {
		background: #e8f5e9;
		color: #2e7d32;
	}

	@media (max-width: 480px) {
		.group-card,
		.inline-form {
			flex-direction: column;
			align-items: stretch;
		}

		.inline-form input,
		.group-card input {
			width: 100%;
			min-width: 0;
			flex: none;
		}

		.group-card .inline-form {
			flex: none;
			width: 100%;
		}
	}

	@media (min-width: 768px) {
		.container {
			padding: 2rem;
		}

		.panel {
			padding: 1.5rem;
		}

		.table-container {
			display: block;
		}

		.card-container {
			display: none;
		}
	}

	:global([data-theme='dark']) h1,
	:global([data-theme='dark']) h2,
	:global([data-theme='dark']) .user-name {
		color: #e0e8f5;
	}

	:global([data-theme='dark']) .subtitle {
		color: #ff6b6b;
	}

	:global([data-theme='dark']) .panel {
		background: #1e2749;
		border-color: #4a5d8a;
	}

	:global([data-theme='dark']) .group-card,
	:global([data-theme='dark']) .user-card {
		background: #2a3a5a;
		border-color: #4a5d8a;
	}

	:global([data-theme='dark']) input,
	:global([data-theme='dark']) select {
		background: #2a3a5a;
		border-color: #4a5d8a;
		color: #e0e8f5;
	}

	:global([data-theme='dark']) td {
		color: #e0e8f5;
		border-bottom-color: #2a3a5a;
	}

	:global([data-theme='dark']) .user-sport,
	:global([data-theme='dark']) .user-email,
	:global([data-theme='dark']) .empty {
		color: #a0b4d0;
	}
</style>
