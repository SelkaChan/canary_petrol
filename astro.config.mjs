// @ts-check
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'astro/config';
import vercel from '@astrojs/vercel';

const root = fileURLToPath(new URL('.', import.meta.url));

// The ministry endpoint answers in about two seconds from Europe and stalls from
// Vercel's default region (Washington). Pin the function to Paris after the adapter
// writes its function config.
function vercelInParis() {
	const integration = vercel({ maxDuration: 30 });
	const done = integration.hooks['astro:build:done'];
	integration.hooks['astro:build:done'] = async (args) => {
		if (done) await done(args);
		const functionsDir = join(root, '.vercel', 'output', 'functions');
		const entries = await readdir(functionsDir);
		for (const entry of entries) {
			if (!entry.endsWith('.func')) continue;
			const configPath = join(functionsDir, entry, '.vc-config.json');
			const config = JSON.parse(await readFile(configPath, 'utf8'));
			config.regions = ['cdg1'];
			await writeFile(configPath, `${JSON.stringify(config, null, 2)}\n`);
		}
	};
	return integration;
}

// https://astro.build/config
export default defineConfig({
	output: 'server',
	adapter: vercelInParis(),
	devToolbar: {
		enabled: false,
	},
});
