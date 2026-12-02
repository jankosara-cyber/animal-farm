import { neon } from '@neondatabase/serverless';

function readDatabaseUrl() {
	const env = import.meta.env as Record<string, string | undefined>;
	return (
		env.DATABASE_URL_UNPOOLED ||
		env.DATABASE_URL ||
		process.env.DATABASE_URL_UNPOOLED ||
		process.env.DATABASE_URL ||
		null
	);
}

export function getSql() {
	const url = readDatabaseUrl();
	if (!url) return null;
	return neon(url);
}
