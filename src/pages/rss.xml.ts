import rss from '@astrojs/rss';
import { getCollection } from 'astro:content';
import type { APIContext } from 'astro';

export async function GET(context: APIContext) {
	const logs = (await getCollection('logs')).sort(
		(a, b) => b.data.date.valueOf() - a.data.date.valueOf(),
	);

	const site = context.site ?? new URL(context.request.url).origin;

	return rss({
		title: 'Zvieracia Farma',
		description: 'Dystopický archív postapokalyptických príbehov.',
		site,
		items: logs.map((log) => ({
			title: log.data.title,
			description: log.data.description,
			pubDate: log.data.date,
			link: `/log/${log.id}/`,
			categories: log.data.tags,
		})),
	});
}
