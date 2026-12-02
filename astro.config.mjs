// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// https://astro.build/config
export default defineConfig({
	site: 'https://animal-farm-wine.vercel.app',
	trailingSlash: 'never',
	build: {
		format: 'file',
	},
	integrations: [
		sitemap({
			filter: (page) => !page.includes('/tag/'),
		}),
	],
});
