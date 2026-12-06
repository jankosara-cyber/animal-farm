import { mkdir, rm, writeFile } from 'node:fs/promises';
import { basename, extname, join } from 'node:path';
import { imageSize } from 'image-size';
import sharp from 'sharp';
import { tryGetUnpooledSql } from './db.ts';

const outRoot = join(process.cwd(), 'public', 'articles');
const manifestPath = join(outRoot, 'manifest.json');
const VARIANT_WIDTHS = [640, 800, 1024] as const;

type ManifestEntry = {
	width: number;
	height: number;
	srcset: string;
};

async function main() {
	const sql = tryGetUnpooledSql();
	if (!sql) {
		console.log('DATABASE_URL_UNPOOLED unset; skipping image materialize');
		return;
	}

	let rows;
	try {
		rows = await sql`
			select
				a.slug,
				i.filename,
				i.bytes
			from article_images i
			inner join articles a on a.id = i.article_id
			where a.published_at is not null
			order by a.slug, i.sort_order, i.filename
		`;
	} catch (error) {
		const message = error instanceof Error ? error.message : String(error);
		console.warn(`skipping image materialize: ${message}`);
		return;
	}

	await rm(outRoot, { recursive: true, force: true });
	await mkdir(outRoot, { recursive: true });

	const manifest: Record<string, ManifestEntry> = {};

	for (const row of rows) {
		const slug = String(row.slug);
		const filename = String(row.filename);
		const dir = join(outRoot, slug);
		await mkdir(dir, { recursive: true });
		const bytes = row.bytes as Buffer | Uint8Array | string;
		const buffer = Buffer.isBuffer(bytes)
			? bytes
			: typeof bytes === 'string'
				? Buffer.from(bytes, 'base64')
				: Buffer.from(bytes);
		await writeFile(join(dir, filename), buffer);

		const stem = basename(filename, extname(filename));
		const srcsetParts: string[] = [];

		for (const width of VARIANT_WIDTHS) {
			const variantName = `${stem}-${width}.webp`;
			const variantPath = join(dir, variantName);
			try {
				await sharp(buffer)
					.resize({
						width,
						withoutEnlargement: true,
					})
					.webp({ quality: 78 })
					.toFile(variantPath);
				srcsetParts.push(`/articles/${slug}/${variantName} ${width}w`);
			} catch (error) {
				const message = error instanceof Error ? error.message : String(error);
				console.warn(`could not write ${slug}/${variantName}: ${message}`);
			}
		}

		try {
			const size = imageSize(buffer);
			if (size.width && size.height) {
				manifest[`${slug}/${filename}`] = {
					width: size.width,
					height: size.height,
					srcset: srcsetParts.join(', '),
				};
			}
		} catch (error) {
			const message = error instanceof Error ? error.message : String(error);
			console.warn(`could not size ${slug}/${filename}: ${message}`);
		}
	}

	await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
	console.log(
		`materialized ${rows.length} images into public/articles (${Object.keys(manifest).length} sized)`,
	);
}

main().catch((error) => {
	console.error(error);
	process.exit(1);
});
