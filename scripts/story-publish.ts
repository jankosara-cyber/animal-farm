import { access, copyFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { buildDir, formatError, slugArg } from './story.ts';

async function exists(path: string) {
	try {
		await access(path);
		return true;
	} catch {
		return false;
	}
}

async function main() {
	const slug = slugArg('story:publish');
	const root = buildDir(slug);
	const storyMp4 = join(root, 'story.mp4');
	const storyVtt = join(root, 'story.vtt');
	const poster = join(root, 'stills', '01.jpg');
	if (!(await exists(storyMp4))) throw new Error(`Missing ${storyMp4}. Run story:render first.`);
	if (!(await exists(storyVtt))) throw new Error(`Missing ${storyVtt}. Run story:render first.`);
	if (!(await exists(poster))) throw new Error(`Missing poster still ${poster}`);

	const outDir = join(process.cwd(), 'public', 'stories', slug);
	await mkdir(outDir, { recursive: true });
	await copyFile(storyMp4, join(outDir, 'story.mp4'));
	await copyFile(storyVtt, join(outDir, 'story.vtt'));
	await copyFile(poster, join(outDir, 'poster.jpg'));
	console.log(outDir);
}

main().catch((error) => {
	console.error(formatError(error));
	process.exit(1);
});
