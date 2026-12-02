import { neon, neonConfig, Pool } from '@neondatabase/serverless';
import ws from 'ws';
import { loadEnv } from './load-env.ts';

neonConfig.webSocketConstructor = ws;

loadEnv();

function requireUnpooledUrl() {
	const url = process.env.DATABASE_URL_UNPOOLED;
	if (!url) {
		throw new Error(
			'DATABASE_URL_UNPOOLED is not set. Create the Neon project and add the unpooled connection string to .env.',
		);
	}
	return url;
}

/** HTTP SQL helper for simple queries. */
export function getUnpooledSql() {
	return neon(requireUnpooledUrl());
}

export function tryGetUnpooledSql() {
	loadEnv();
	const url = process.env.DATABASE_URL_UNPOOLED;
	if (!url) return null;
	return neon(url);
}

/** WebSocket pool for multi-statement migrations and transactions. */
export function getUnpooledPool() {
	return new Pool({ connectionString: requireUnpooledUrl(), max: 1 });
}
