import { access, mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { getUnpooledSql } from './db.ts';
import {
	buildDir,
	forceRun,
	formatError,
	gemini,
	readShotlist,
	slugArg,
} from './story.ts';

const STYLE = [
	'Use the reference image only as the visual style: editorial engraving, dense cross-hatching, warm salmon and wood, navy suits, a red banner with a plain white pig silhouette.',
	'Draw a new scene in that same style.',
	'No letters, no numbers, no captions, no watermarks, no logos.',
].join(' ');

async function exists(path: string) {
	try {
		await access(path);
		return true;
	} catch {
		return false;
	}
}

async function referenceImage(slug: string) {
	const path = join(buildDir(slug), 'reference.jpg');
	if (!(await exists(path))) {
		const sql = getUnpooledSql();
		const rows = await sql`
			select i.bytes
			from article_images i
			join articles a on a.id = i.article_id
			where a.slug = ${slug}
			order by i.sort_order
			limit 1
		`;
		const bytes = rows[0]?.bytes;
		if (!bytes) throw new Error(`No cover image for ${slug}`);
		const buffer = Buffer.isBuffer(bytes)
			? bytes
			: typeof bytes === 'string'
				? Buffer.from(bytes, 'base64')
				: Buffer.from(bytes);
		await mkdir(buildDir(slug), { recursive: true });
		await writeFile(path, buffer);
	}
	return readFile(path);
}

async function main() {
	const slug = slugArg('story:stills');
	const shotlist = await readShotlist(slug);
	const dir = join(buildDir(slug), 'stills');
	await mkdir(dir, { recursive: true });
	const reference = (await referenceImage(slug)).toString('base64');
	const ai = gemini();

	for (const beat of shotlist.beats) {
		const path = join(dir, `${beat.id}.jpg`);
		if (!forceRun() && (await exists(path))) {
			console.log(`${beat.id} kept`);
			continue;
		}

		const interaction = await ai.interactions.create({
			model: 'gemini-nano-banana-2.1',
			input: [
				{ type: 'text', text: `${STYLE}\n\nScene: ${beat.picture}` },
				{ type: 'image', mime_type: 'image/jpeg', data: reference },
			],
			response_format: {
				type: 'image',
				mime_type: 'image/jpeg',
				aspect_ratio: '16:9',
				image_size: '1K',
			},
		});

		const data = interaction.output_image?.data;
		if (!data) throw new Error(`${beat.id}: Gemini returned no image`);
		await writeFile(path, Buffer.from(data, 'base64'));
		console.log(`${beat.id} written`);
	}
}

main().catch((error) => {
	console.error(formatError(error));
	process.exit(1);
});
