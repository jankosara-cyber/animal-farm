import { getSql } from './db';

export type ArticleStatus = 'intact' | 'partial' | 'corrupted';

export type Article = {
	id: string;
	slug: string;
	title: string;
	description: string;
	body: string;
	publishedAt: Date;
	place: string;
	status: ArticleStatus;
	series: string | null;
	tags: string[];
};

type ArticleRow = {
	id: string | number | bigint;
	slug: string;
	title: string;
	description: string;
	body: string;
	published_at: Date | string;
	place: string;
	status: ArticleStatus;
	series: string | null;
	tags: string[] | null;
};

function mapArticle(row: ArticleRow): Article {
	return {
		id: String(row.id),
		slug: row.slug,
		title: row.title,
		description: row.description,
		body: row.body,
		publishedAt: row.published_at instanceof Date ? row.published_at : new Date(row.published_at),
		place: row.place,
		status: row.status,
		series: row.series,
		tags: row.tags ?? [],
	};
}

export async function listPublishedArticleSlugs(): Promise<string[]> {
	const sql = getSql();
	if (!sql) return [];

	try {
		const rows = await sql`
			select slug
			from articles
			where published_at is not null
			order by published_at desc
		`;
		return rows.map((row) => String(row.slug));
	} catch {
		return [];
	}
}

export async function getPublishedArticle(slug: string): Promise<Article | null> {
	const sql = getSql();
	if (!sql) return null;

	try {
		const rows = await sql`
			select
				a.id,
				a.slug,
				a.title,
				a.description,
				a.body,
				a.published_at,
				a.place,
				a.status,
				a.series,
				coalesce(
					(
						select array_agg(t.tag order by t.tag)
						from article_tags t
						where t.article_id = a.id
					),
					'{}'
				) as tags
			from articles a
			where a.slug = ${slug}
				and a.published_at is not null
			limit 1
		`;

		if (rows.length === 0) return null;
		return mapArticle(rows[0] as ArticleRow);
	} catch {
		return null;
	}
}
