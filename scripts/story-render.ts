import { access, mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { bundle } from '@remotion/bundler';
import { renderMedia, selectComposition } from '@remotion/renderer';
import type { StoryProps, StoryScene } from '../remotion/types.ts';
import {
	buildDir,
	formatError,
	readShotlist,
	slugArg,
	wavSeconds,
} from './story.ts';

const FPS = 30;

async function exists(path: string) {
	try {
		await access(path);
		return true;
	} catch {
		return false;
	}
}

function formatVttTime(seconds: number) {
	const totalMs = Math.max(0, Math.round(seconds * 1000));
	const hours = Math.floor(totalMs / 3_600_000);
	const minutes = Math.floor((totalMs % 3_600_000) / 60_000);
	const secs = Math.floor((totalMs % 60_000) / 1000);
	const ms = totalMs % 1000;
	return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(ms).padStart(3, '0')}`;
}

async function main() {
	const slug = slugArg('story:render');
	const shotlist = await readShotlist(slug);
	const root = buildDir(slug);
	const stillsDir = join(root, 'stills');
	const clipsDir = join(root, 'clips');
	const voiceDir = join(root, 'voice');
	await mkdir(root, { recursive: true });

	const scenes: StoryScene[] = [];
	let cursorSeconds = 0;
	const cues: string[] = ['WEBVTT', ''];

	for (const beat of shotlist.beats) {
		const stillPath = join(stillsDir, `${beat.id}.jpg`);
		const voicePath = join(voiceDir, `${beat.id}.wav`);
		const clipPath = join(clipsDir, `${beat.id}.mp4`);
		if (!(await exists(stillPath))) throw new Error(`Missing still ${stillPath}`);
		if (!(await exists(voicePath))) throw new Error(`Missing voice ${voicePath}`);

		const voice = await readFile(voicePath);
		const seconds = wavSeconds(voice) ?? 6;
		const durationInFrames = Math.max(1, Math.round(seconds * FPS));
		const start = cursorSeconds;
		const end = cursorSeconds + seconds;
		cursorSeconds = end;

		cues.push(`${beat.id}`);
		cues.push(`${formatVttTime(start)} --> ${formatVttTime(end)}`);
		cues.push(beat.line);
		cues.push('');

		scenes.push({
			id: beat.id,
			line: beat.line,
			durationInFrames,
			stillSrc: `stills/${beat.id}.jpg`,
			clipSrc: (await exists(clipPath)) ? `clips/${beat.id}.mp4` : null,
			voiceSrc: `voice/${beat.id}.wav`,
		});
	}

	const props: StoryProps = {
		title: shotlist.title,
		series: shotlist.series,
		place: shotlist.place,
		scenes,
	};

	const vttPath = join(root, 'story.vtt');
	await writeFile(vttPath, `${cues.join('\n')}\n`);

	const entry = resolve(process.cwd(), 'remotion/index.ts');
	const serveUrl = await bundle({
		entryPoint: entry,
		publicDir: root,
		webpackOverride: (config) => config,
	});

	const composition = await selectComposition({
		serveUrl,
		id: 'StoryVideo',
		inputProps: props,
		timeoutInMilliseconds: 120_000,
	});

	const outPath = join(root, 'story.mp4');
	await renderMedia({
		composition,
		serveUrl,
		codec: 'h264',
		outputLocation: outPath,
		inputProps: props,
		timeoutInMilliseconds: 120_000,
	});

	console.log(outPath);
	console.log(vttPath);
	console.log(
		`scenes ${scenes.length}, duration ${cursorSeconds.toFixed(1)}s, clips ${scenes.filter((s) => s.clipSrc).length}`,
	);
}

main().catch((error) => {
	console.error(formatError(error));
	process.exit(1);
});
