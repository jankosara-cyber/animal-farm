// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

/** @type {Promise<Map<string, Date>> | null} */
let articleDatesPromise = null;

async function getArticleDates() {
	if (!articleDatesPromise) {
		articleDatesPromise = (async () => {
			/** @type {Map<string, Date>} */
			const dates = new Map();
			try {
				const { tryGetUnpooledSql } = await import('./scripts/db.ts');
				const sql = tryGetUnpooledSql();
				if (!sql) return dates;

				const rows = await sql`
					select slug, published_at
					from articles
					where published_at is not null
					order by published_at desc
				`;

				for (const row of rows) {
					const publishedAt =
						row.published_at instanceof Date
							? row.published_at
							: new Date(String(row.published_at));
					dates.set(`/log/${String(row.slug)}`, publishedAt);
				}
			} catch (error) {
				const message = error instanceof Error ? error.message : String(error);
				console.warn(`sitemap lastmod skipped: ${message}`);
			}
			return dates;
		})();
	}
	return articleDatesPromise;
}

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
			serialize: async (item) => {
				const dates = await getArticleDates();
				const pathname = new URL(item.url).pathname.replace(/\/$/, '') || '/';
				const storyDate = dates.get(pathname);
				if (storyDate) {
					item.lastmod = storyDate;
					return item;
				}

				if (pathname === '/' || pathname === '/about' || pathname === '/archive') {
					const newest = [...dates.values()].sort(
						(a, b) => b.getTime() - a.getTime(),
					)[0];
					if (newest) item.lastmod = newest;
				}

				return item;
			},
		}),
	],
});
