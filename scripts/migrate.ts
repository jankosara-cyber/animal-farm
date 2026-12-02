import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { getUnpooledPool } from './db.ts';

const migrationsDir = join(process.cwd(), 'db', 'migrations');

async function main() {
	const pool = getUnpooledPool();
	const client = await pool.connect();

	try {
		await client.query(`
			create table if not exists schema_migrations (
				id text primary key,
				applied_at timestamptz not null default now()
			)
		`);

		const applied = await client.query<{ id: string }>(
			'select id from schema_migrations order by id',
		);
		const appliedIds = new Set(applied.rows.map((row) => row.id));

		const files = (await readdir(migrationsDir))
			.filter((name) => name.endsWith('.sql'))
			.sort();

		for (const file of files) {
			if (appliedIds.has(file)) {
				console.log(`skip ${file}`);
				continue;
			}

			const path = join(migrationsDir, file);
			const body = await readFile(path, 'utf8');
			console.log(`apply ${file}`);

			await client.query('begin');
			try {
				await client.query(body);
				await client.query('insert into schema_migrations (id) values ($1)', [file]);
				await client.query('commit');
			} catch (error) {
				await client.query('rollback');
				throw error;
			}
		}

		console.log('migrations complete');
	} finally {
		client.release();
		await pool.end();
	}
}

main().catch((error) => {
	console.error(error);
	process.exit(1);
});
