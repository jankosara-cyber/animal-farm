import { access, mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import {
	buildDir,
	forceRun,
	formatError,
	gemini,
	readShotlist,
	slugArg,
} from './story.ts';

async function exists(path: string) {
	try {
		await access(path);
		return true;
	} catch {
		return false;
	}
}

async function main() {
	const slug = slugArg('story:motion');
	const only = process.argv
		.filter((arg) => /^\d{2}$/.test(arg))
		.map((arg) => arg);
	const shotlist = await readShotlist(slug);
	const stillsDir = join(buildDir(slug), 'stills');
	const clipsDir = join(buildDir(slug), 'clips');
	await mkdir(clipsDir, { recursive: true });
	const ai = gemini();

	for (const beat of shotlist.beats) {
		if (only.length > 0 && !only.includes(beat.id)) continue;

		const stillPath = join(stillsDir, `${beat.id}.jpg`);
		const clipPath = join(clipsDir, `${beat.id}.mp4`);
		if (!(await exists(stillPath))) {
			throw new Error(`Missing still for ${beat.id}: ${stillPath}`);
		}
		if (!forceRun() && (await exists(clipPath))) {
			console.log(`${beat.id} kept`);
			continue;
		}

		const still = (await readFile(stillPath)).toString('base64');
		const prompt = [
			'Animate this engraved illustration. Keep the exact same illustration style, cross-hatching, colors, and composition.',
			'Do not turn it into live-action or photoreal footage.',
			'No new objects, no readable text, no speech, no music.',
			`Camera and subject motion: ${beat.motion}`,
		].join(' ');

		const interaction = await ai.interactions.create({
			model: 'gemini-omni-1.2-flash',
			input: [
				{ type: 'image', mime_type: 'image/jpeg', data: still },
				{ type: 'text', text: prompt },
			],
			response_format: {
				type: 'video',
				aspect_ratio: '16:9',
				duration: '6s',
			},
			generation_config: {
				video_config: {
					task: 'image_to_video',
				},
			},
		});

		const data = interaction.output_video?.data;
		if (!data) throw new Error(`${beat.id}: Gemini returned no video`);
		await writeFile(clipPath, Buffer.from(data, 'base64'));
		console.log(`${beat.id} written`);
	}
}

main().catch((error) => {
	console.error(formatError(error));
	process.exit(1);
});
