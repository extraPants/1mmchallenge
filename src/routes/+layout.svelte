<script lang="ts">
	import favicon from '$lib/assets/favicon.svg';
	import Navbar from '$lib/components/Navbar.svelte';
	import type { LayoutData } from './$types';
	import { theme } from '$lib/stores/theme';
	import { onMount } from 'svelte';

	let { children, data }: { children: any; data: LayoutData } = $props();
	
	onMount(() => {
		// Ensure theme is applied on mount
		theme.subscribe((value) => {
			document.documentElement.setAttribute('data-theme', value);
		});
	});
</script>

<svelte:head>
	<title>1 Million Meter Challenge</title>
	<link rel="icon" href={favicon} />
</svelte:head>

<div class="app">
	<Navbar data={data} />
	<main class="main-content">
		{@render children()}
	</main>
	<footer class="site-footer">
		<a href="/release-notes">Release Notes</a>
		<span class="footer-sep" aria-hidden="true">·</span>
		<span>
			An
			<a href="https://extrapants.com" target="_blank" rel="noopener noreferrer">extraPants.com</a>
			webapp
		</span>
	</footer>
</div>

<style>
	:global(*) {
		box-sizing: border-box;
		margin: 0;
		padding: 0;
	}

	:global(body) {
		font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, Cantarell,
			sans-serif;
		line-height: 1.6;
		color: #002868;
		background: linear-gradient(180deg, #ffffff 0%, #f0f4ff 100%);
		background-attachment: fixed;
		transition: background 0.3s ease, color 0.3s ease;
	}
	
	:global([data-theme='dark'] body) {
		color: #e0e8f5;
		background: linear-gradient(180deg, #1a1a2e 0%, #16213e 100%);
	}

	.app {
		min-height: 100vh;
		display: flex;
		flex-direction: column;
	}
	
	.main-content {
		flex: 1;
	}

	.site-footer {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-items: center;
		gap: 0.35rem 0.55rem;
		padding: 0.7rem 0.85rem 0.95rem;
		color: #5b6b88;
		font-size: 0.78rem;
		text-align: center;
	}

	.site-footer a {
		color: #002868;
		font-weight: 600;
		text-decoration: none;
	}

	.site-footer a:hover {
		text-decoration: underline;
	}

	.footer-sep {
		color: #8aa0c8;
	}

	:global([data-theme='dark']) .site-footer {
		color: #a0b4d0;
	}

	:global([data-theme='dark']) .site-footer a {
		color: #e0e8f5;
	}

	:global([data-theme='dark']) .footer-sep {
		color: #6d82a8;
	}
</style>
