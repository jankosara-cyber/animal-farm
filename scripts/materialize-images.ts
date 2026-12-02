import { mkdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tryGetUnpooledSql } from './db.ts';

const outRoot = join(process.cwd(), 'public', 'articles');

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

	for (const row of rows) {
		const dir = join(outRoot, String(row.slug));
		await mkdir(dir, { recursive: true });
		const bytes = row.bytes as Buffer | Uint8Array | string;
		const buffer = Buffer.isBuffer(bytes)
			? bytes
			: typeof bytes === 'string'
				? Buffer.from(bytes, 'base64')
				: Buffer.from(bytes);
		await writeFile(join(dir, String(row.filename)), buffer);
	}

	console.log(`materialized ${rows.length} images into public/articles`);
}

main().catch((error) => {
	console.error(error);
	process.exit(1);
});
