import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { buildDir, formatError, gemini, readShotlist, storyDir } from './story.ts';

const DESIGN = [
	'A charismatic man of 48, Generation X, from Slovakia.',
	'Native Slovak accent, not Hungarian and not Czech.',
	'Independent, a little tough, never a thug and never a drill sergeant.',
	'He explains things with confidence and quiet persuasive power.',
	'A deep baritone, full in the chest, lower than a typical speaking voice, with a little warmth and a little grit.',
	'Lively natural pace, magnetic, not sleepy, not slow, not shouted, not a commercial announcer.',
].join(' ');

const STYLE = 'Deep, confident, and persuasive. Natural lively pace, not slow.';

async function main() {
	const slug = 'pravo-na-prikrmenie';
	const shotlist = await readShotlist(slug);
	const line = shotlist.beats[0]?.line;
	if (!line) throw new Error('Shot list has no first line');

	const ai = gemini();
	const voicePath = join(storyDir(slug), 'voice.json');
	let voiceId: string | undefined;
	if (!process.argv.includes('--design')) {
		try {
			const saved = JSON.parse(await readFile(voicePath, 'utf8')) as { id?: string };
			voiceId = saved.id;
		} catch {
			voiceId = undefined;
		}
	}
	if (!voiceId) {
		const created = await ai.voices.create({
			store: true,
			voice: {
				type: 'prompted',
				display_name: 'Hlbší',
				language_code: 'sk-SK',
				region_code: 'SK',
				gender: 'male',
				pitch: 'low',
				persona: 'Narrator',
				context: 'News',
				description: 'Deeper charismatic Slovak explainer, late forties',
				prompted: { input: DESIGN },
			},
		});
		voiceId = created.id;
		if (!voiceId) throw new Error('Voice design returned no id');
		await writeFile(
			voicePath,
			JSON.stringify(
				{ id: voiceId, display_name: created.display_name, design: DESIGN, style: STYLE },
				null,
				2,
			),
		);
	}

	const interaction = await ai.interactions.create({
		model: 'gemini-3.8-flash-tts',
		input: [
			{
				type: 'user_input',
						content: [
							{
								type: 'text',
								text: line,
								annotations: [{ type: 'speech_metadata', style: STYLE }],
							},
						],
			},
		],
		response_format: { type: 'audio' },
		generation_config: {
			speech_config: [{ voice: voiceId, language: 'sk' }],
		},
	});

	const data = interaction.output_audio?.data;
	if (!data) throw new Error('Gemini returned no audio for the designed voice');

	const dir = join(buildDir(slug), 'voice-samples');
	await mkdir(dir, { recursive: true });
	const path = join(dir, 'hlbsi-01.wav');
	await writeFile(path, Buffer.from(data, 'base64'));
	console.log(voiceId);
	console.log(path);
}

main().catch((error) => {
	console.error(formatError(error));
	process.exit(1);
});
