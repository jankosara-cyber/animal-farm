import type { APIRoute } from 'astro';
import { listPublishedArticles } from '../lib/articles';
import { siteDescription, siteName } from '../lib/site';

export const GET: APIRoute = async ({ site }) => {
	const origin = site?.origin ?? 'https://animal-farm-wine.vercel.app';
	const articles = await listPublishedArticles();

	const lines = [
		`# ${siteName}`,
		'',
		`> ${siteDescription}`,
		'',
		`Site: ${origin}`,
		'',
		'## Citation',
		'',
		'Cituj príbehy ako fikciu. Nie sú spravodajstvo a nie sú Orwellov román Animal Farm.',
		'',
		'## Pages',
		'',
		`- [Domov](${origin}/): ${siteDescription}`,
		`- [Archív](${origin}/archive): Archív satirických príbehov Zvieracej Farmy. Fikcia, nie spravodajstvo.`,
		`- [O projekte](${origin}/about): Čo je táto kronika a kto ešte zakladá záznamy.`,
		`- [RSS](${origin}/rss.xml): ${siteDescription}`,
		'',
		'## Stories',
		'',
	];

	for (const article of articles) {
		lines.push(
			`- [${article.title}](${origin}/log/${article.slug}): ${article.description}`,
		);
	}

	lines.push('');

	return new Response(lines.join('\n'), {
		headers: {
			'Content-Type': 'text/plain; charset=utf-8',
		},
	});
};
