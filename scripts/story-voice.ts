import { access, mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import {
	buildDir,
	forceRun,
	formatError,
	gemini,
	readShotlist,
	slugArg,
	wavSeconds,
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
	const slug = slugArg('story:voice');
	const shotlist = await readShotlist(slug);
	const dir = join(buildDir(slug), 'voice');
	await mkdir(dir, { recursive: true });
	const ai = gemini();
	let total = 0;

	for (const beat of shotlist.beats) {
		const path = join(dir, `${beat.id}.wav`);
		if (!forceRun() && (await exists(path))) {
			console.log(`${beat.id} kept`);
			continue;
		}

		const interaction = await ai.interactions.create({
			model: 'gemini-3.8-flash-tts',
			input: [
				{
					type: 'user_input',
					content: [
						{
							type: 'text',
							text: beat.line,
							annotations: [
								{
									type: 'speech_metadata',
									style: shotlist.delivery,
								},
							],
						},
					],
				},
			],
			response_format: { type: 'audio' },
			generation_config: {
				speech_config: [{ voice: shotlist.voice, language: 'sk' }],
			},
		});

		const data = interaction.output_audio?.data;
		if (!data) throw new Error(`${beat.id}: Gemini returned no audio`);
		const buffer = Buffer.from(data, 'base64');
		await writeFile(path, buffer);
		const seconds = wavSeconds(buffer);
		if (seconds) total += seconds;
		console.log(
			`${beat.id} ${seconds ? `${seconds.toFixed(1)}s` : `${buffer.length} bytes`}`,
		);
	}

	if (total) console.log(`spoken ${total.toFixed(1)}s across new lines`);
}

main().catch((error) => {
	console.error(formatError(error));
	process.exit(1);
});
