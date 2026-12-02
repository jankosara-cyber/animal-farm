import type { APIRoute } from 'astro';
import { listPublishedArticles } from '../lib/articles';

export const GET: APIRoute = async ({ site }) => {
	const origin = site?.origin ?? 'https://animal-farm-wine.vercel.app';
	const articles = await listPublishedArticles();

	const lines = [
		'# Zvieracia Farma',
		'',
		`> Fiktívna kronika jednej farmy. Satirické príbehy o moci, pamäti a absurdite.`,
		'',
		'Dystopický archív postapokalyptických príbehov.',
		'',
		`Site: ${origin}`,
		'',
		'## Pages',
		'',
		`- [Domov](${origin}/): Fiktívna kronika jednej farmy. Satirické príbehy o moci, pamäti a absurdite.`,
		`- [Archív](${origin}/archive): Všetky obnovené prenosy uložené v archíve Zvieracej Farmy.`,
		`- [O projekte](${origin}/about): Čo je tento archív a kto ešte zakladá záznamy.`,
		`- [RSS](${origin}/rss.xml): Dystopický archív postapokalyptických príbehov.`,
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
