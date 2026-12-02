import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { getSql } from './db';

export type ArticleStatus = 'intact' | 'partial' | 'corrupted';

export type ArticleCover = {
	src: string;
	alt: string;
	width: number;
	height: number;
	srcset: string | null;
};

type CoverManifestEntry = {
	width: number;
	height: number;
	srcset?: string;
};

type CoverManifest = Record<string, CoverManifestEntry>;

const DEFAULT_COVER_WIDTH = 1024;
const DEFAULT_COVER_HEIGHT = 576;

let coverManifest: CoverManifest | null = null;

function readCoverManifest(): CoverManifest {
	if (coverManifest) return coverManifest;
	try {
		const raw = readFileSync(
			join(process.cwd(), 'public', 'articles', 'manifest.json'),
			'utf8',
		);
		coverManifest = JSON.parse(raw) as CoverManifest;
	} catch {
		coverManifest = {};
	}
	return coverManifest;
}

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
	cover: ArticleCover | null;
};

export type Article = ArticleSummary & {
	body: string;
};

type CoverRow = {
	filename: string;
	alt: string;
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
	cover: CoverRow | string | null;
};

type ArticleRow = ArticleSummaryRow & {
	body: string;
};

function mapPublishedAt(value: Date | string) {
	return value instanceof Date ? value : new Date(value);
}

function mapCover(slug: string, cover: CoverRow | string | null): ArticleCover | null {
	if (!cover) return null;
	const parsed =
		typeof cover === 'string' ? (JSON.parse(cover) as CoverRow) : cover;
	if (!parsed?.filename) return null;
	const sized = readCoverManifest()[`${slug}/${parsed.filename}`];
	return {
		src: `/articles/${slug}/${parsed.filename}`,
		alt: parsed.alt ?? '',
		width: sized?.width ?? DEFAULT_COVER_WIDTH,
		height: sized?.height ?? DEFAULT_COVER_HEIGHT,
		srcset: sized?.srcset || null,
	};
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
		cover: mapCover(row.slug, row.cover),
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
							) as tags,
							(
								select json_build_object('filename', i.filename, 'alt', i.alt)
								from article_images i
								where i.article_id = a.id
								order by i.sort_order, i.filename
								limit 1
							) as cover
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
							) as tags,
							(
								select json_build_object('filename', i.filename, 'alt', i.alt)
								from article_images i
								where i.article_id = a.id
								order by i.sort_order, i.filename
								limit 1
							) as cover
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
				) as tags,
				(
					select json_build_object('filename', i.filename, 'alt', i.alt)
					from article_images i
					where i.article_id = a.id
					order by i.sort_order, i.filename
					limit 1
				) as cover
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
				) as tags,
				(
					select json_build_object('filename', i.filename, 'alt', i.alt)
					from article_images i
					where i.article_id = a.id
					order by i.sort_order, i.filename
					limit 1
				) as cover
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
