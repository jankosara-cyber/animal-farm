import { readFile, readdir } from 'node:fs/promises';
import { basename, extname, join, resolve } from 'node:path';
import matter from 'gray-matter';
import { getUnpooledPool } from './db.ts';

const STATUS_VALUES = new Set(['intact', 'partial', 'corrupted']);

type ImageMeta = {
	filename: string;
	alt?: string;
	caption?: string;
};

type Frontmatter = {
	title: string;
	description: string;
	date?: string | Date;
	published_at?: string | Date;
	place: string;
	status: string;
	series?: string;
	tags?: string[];
	images?: ImageMeta[];
	draft?: boolean;
};

function contentTypeFor(filename: string) {
	switch (extname(filename).toLowerCase()) {
		case '.jpg':
		case '.jpeg':
			return 'image/jpeg';
		case '.png':
			return 'image/png';
		case '.webp':
			return 'image/webp';
		case '.gif':
			return 'image/gif';
		case '.svg':
			return 'image/svg+xml';
		case '.avif':
			return 'image/avif';
		default:
			return 'application/octet-stream';
	}
}

function toPublishedAt(data: Frontmatter) {
	if (data.draft) return null;
	const raw = data.published_at ?? data.date;
	if (!raw) return null;
	const date = raw instanceof Date ? raw : new Date(raw);
	if (Number.isNaN(date.getTime())) {
		throw new Error(`Invalid published date: ${String(raw)}`);
	}
	return date.toISOString();
}

async function main() {
	const folderArg = process.argv[2];
	if (!folderArg) {
		console.error('Usage: npm run article:upsert -- drafts/<slug>');
		process.exit(1);
	}

	const folder = resolve(process.cwd(), folderArg);
	const slug = basename(folder);
	const articlePath = join(folder, 'article.md');
	const source = await readFile(articlePath, 'utf8');
	const { data, content } = matter(source);
	const frontmatter = data as Frontmatter;

	if (!frontmatter.title || !frontmatter.description || !frontmatter.place || !frontmatter.status) {
		throw new Error('article.md needs title, description, place, and status');
	}
	if (!STATUS_VALUES.has(frontmatter.status)) {
		throw new Error(`status must be one of: ${[...STATUS_VALUES].join(', ')}`);
	}

	const body = content.replace(/^\uFEFF/, '').trimStart();
	const publishedAt = toPublishedAt(frontmatter);
	const tags = (frontmatter.tags ?? []).map((tag) => tag.trim()).filter(Boolean);
	const imageMetas = frontmatter.images ?? [];

	const files = await readdir(folder);
	const imageFiles = new Set(
		files.filter((name) => name !== 'article.md' && !name.startsWith('.')),
	);

	for (const image of imageMetas) {
		if (!imageFiles.has(image.filename)) {
			throw new Error(`Missing image file: ${image.filename}`);
		}
	}

	const pool = getUnpooledPool();
	const client = await pool.connect();

	try {
		await client.query('begin');

		const articleResult = await client.query<{ id: string }>(
			`insert into articles (
				slug, title, description, body, published_at, place, status, series, updated_at
			) values ($1, $2, $3, $4, $5, $6, $7, $8, now())
			on conflict (slug) do update set
				title = excluded.title,
				description = excluded.description,
				body = excluded.body,
				published_at = excluded.published_at,
				place = excluded.place,
				status = excluded.status,
				series = excluded.series,
				updated_at = now()
			returning id`,
			[
				slug,
				frontmatter.title,
				frontmatter.description,
				body,
				publishedAt,
				frontmatter.place,
				frontmatter.status,
				frontmatter.series ?? null,
			],
		);

		const articleId = articleResult.rows[0].id;

		await client.query('delete from article_tags where article_id = $1', [articleId]);
		for (const tag of tags) {
			await client.query(
				'insert into article_tags (article_id, tag) values ($1, $2)',
				[articleId, tag],
			);
		}

		await client.query('delete from article_images where article_id = $1', [articleId]);

		const imagesToWrite =
			imageMetas.length > 0
				? imageMetas
				: [...imageFiles].map((filename) => ({ filename, alt: '', caption: undefined }));

		for (const [index, image] of imagesToWrite.entries()) {
			const bytes = await readFile(join(folder, image.filename));
			await client.query(
				`insert into article_images (
					article_id, filename, alt, caption, content_type, bytes, sort_order
				) values ($1, $2, $3, $4, $5, $6, $7)`,
				[
					articleId,
					image.filename,
					image.alt ?? '',
					image.caption ?? null,
					contentTypeFor(image.filename),
					bytes,
					index,
				],
			);
		}

		await client.query('commit');
		console.log(
			`upserted ${slug} (id ${articleId}, ${tags.length} tags, ${imagesToWrite.length} images, published_at=${publishedAt ?? 'null'})`,
		);
	} catch (error) {
		await client.query('rollback');
		throw error;
	} finally {
		client.release();
		await pool.end();
	}
}

main().catch((error) => {
	console.error(error);
	process.exit(1);
});
