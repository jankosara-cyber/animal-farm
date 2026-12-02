import rss from '@astrojs/rss';
import type { APIContext } from 'astro';
import { listPublishedArticles } from '../lib/articles';

export async function GET(context: APIContext) {
	const articles = await listPublishedArticles();
	const site = context.site ?? new URL(context.request.url).origin;

	return rss({
		title: 'Zvieracia Farma',
		description: 'Dystopický archív postapokalyptických príbehov.',
		site,
		trailingSlash: false,
		items: articles.map((article) => ({
			title: article.title,
			description: article.description,
			pubDate: article.publishedAt,
			link: `/log/${article.slug}`,
			categories: article.tags,
		})),
	});
}
