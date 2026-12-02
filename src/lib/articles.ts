import { getSql } from './db';

export type ArticleStatus = 'intact' | 'partial' | 'corrupted';

export type ArticleSummary = {
	id: string;
	slug: string;
	title: string;
	description: string;
	publishedAt: Date;
	place: string;
	status: ArticleStatus;
	series: string | null;
	tags: string[];
};

export type Article = ArticleSummary & {
	body: string;
};

type ArticleSummaryRow = {
	id: string | number | bigint;
	slug: string;
	title: string;
	description: string;
	published_at: Date | string;
	place: string;
	status: ArticleStatus;
	series: string | null;
	tags: string[] | null;
};

type ArticleRow = ArticleSummaryRow & {
	body: string;
};

function mapPublishedAt(value: Date | string) {
	return value instanceof Date ? value : new Date(value);
}

function mapSummary(row: ArticleSummaryRow): ArticleSummary {
	return {
		id: String(row.id),
		slug: row.slug,
		title: row.title,
		description: row.description,
		publishedAt: mapPublishedAt(row.published_at),
		place: row.place,
		status: row.status,
		series: row.series,
		tags: row.tags ?? [],
	};
}

function mapArticle(row: ArticleRow): Article {
	return {
		...mapSummary(row),
		body: row.body,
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

export async function listPublishedArticles(limit?: number): Promise<ArticleSummary[]> {
	const sql = getSql();
	if (!sql) return [];

	try {
		const rows =
			limit === undefined
				? await sql`
						select
							a.id,
							a.slug,
							a.title,
							a.description,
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
						where a.published_at is not null
						order by a.published_at desc
					`
				: await sql`
						select
							a.id,
							a.slug,
							a.title,
							a.description,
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
						where a.published_at is not null
						order by a.published_at desc
						limit ${limit}
					`;

		return (rows as ArticleSummaryRow[]).map(mapSummary);
	} catch {
		return [];
	}
}

export async function listPublishedTags(): Promise<string[]> {
	const sql = getSql();
	if (!sql) return [];

	try {
		const rows = await sql`
			select distinct t.tag
			from article_tags t
			inner join articles a on a.id = t.article_id
			where a.published_at is not null
			order by t.tag
		`;
		return rows.map((row) => String(row.tag));
	} catch {
		return [];
	}
}

export async function listPublishedArticlesByTag(tag: string): Promise<ArticleSummary[]> {
	const sql = getSql();
	if (!sql) return [];

	try {
		const rows = await sql`
			select
				a.id,
				a.slug,
				a.title,
				a.description,
				a.published_at,
				a.place,
				a.status,
				a.series,
				coalesce(
					(
						select array_agg(t2.tag order by t2.tag)
						from article_tags t2
						where t2.article_id = a.id
					),
					'{}'
				) as tags
			from articles a
			inner join article_tags t on t.article_id = a.id
			where a.published_at is not null
				and t.tag = ${tag}
			order by a.published_at desc
		`;
		return (rows as ArticleSummaryRow[]).map(mapSummary);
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
