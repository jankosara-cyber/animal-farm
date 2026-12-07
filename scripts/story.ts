import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { GoogleGenAI } from '@google/genai';
import { loadEnv } from './load-env.ts';

loadEnv();

export type Beat = {
	id: string;
	line: string;
	picture: string;
	motion: string;
};

export type Shotlist = {
	slug: string;
	title: string;
	place: string;
	series: string;
	voice: string;
	delivery: string;
	beats: Beat[];
};

export function storyDir(slug: string) {
	return join(process.cwd(), 'stories', slug);
}

export function buildDir(slug: string) {
	return join(storyDir(slug), 'build');
}

export async function readShotlist(slug: string): Promise<Shotlist> {
	const raw = await readFile(join(storyDir(slug), 'shotlist.json'), 'utf8');
	const shotlist = JSON.parse(raw) as Shotlist;
	if (!shotlist.beats?.length) throw new Error(`No beats in stories/${slug}/shotlist.json`);
	return shotlist;
}

export function gemini() {
	const apiKey = process.env.GEMINI_API_KEY;
	if (!apiKey) throw new Error('GEMINI_API_KEY is not set in .env');
	return new GoogleGenAI({ apiKey, apiVersion: 'v1beta' });
}

export function slugArg(script: string) {
	const slug = process.argv[2];
	if (!slug || slug.startsWith('--')) {
		console.error(`Usage: npm run ${script} -- <slug>`);
		process.exit(1);
	}
	return slug;
}

export function forceRun() {
	return process.argv.includes('--force');
}

export function wavSeconds(buffer: Buffer) {
	if (buffer.toString('ascii', 0, 4) !== 'RIFF') return null;
	let offset = 12;
	let sampleRate = 0;
	let channels = 0;
	let bits = 0;
	let dataSize = 0;
	while (offset + 8 <= buffer.length) {
		const id = buffer.toString('ascii', offset, offset + 4);
		const size = buffer.readUInt32LE(offset + 4);
		if (id === 'fmt ') {
			channels = buffer.readUInt16LE(offset + 10);
			sampleRate = buffer.readUInt32LE(offset + 12);
			bits = buffer.readUInt16LE(offset + 22);
		} else if (id === 'data') {
			dataSize = size;
			break;
		}
		offset += 8 + size + (size % 2);
	}
	if (!sampleRate || !channels || !bits || !dataSize) return null;
	return dataSize / (sampleRate * channels * (bits / 8));
}

export function formatError(error: unknown) {
	if (error instanceof Error) return error.message;
	return String(error);
}
