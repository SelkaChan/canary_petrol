import type { APIRoute } from 'astro';
import { getPrices } from '../../lib/carburantes';

export const prerender = false;

export const GET: APIRoute = async ({ url }) => {
	const fresh = url.searchParams.get('fresh') === '1';
	const snapshot = await getPrices(fresh);
	const status = snapshot.stations.length === 0 && snapshot.error ? 503 : 200;

	return new Response(JSON.stringify(snapshot), {
		status,
		headers: {
			'Content-Type': 'application/json; charset=utf-8',
			'Cache-Control': 'no-store',
		},
	});
};
