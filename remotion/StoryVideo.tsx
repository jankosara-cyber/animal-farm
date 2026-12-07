import React from 'react';
import {
	AbsoluteFill,
	Audio,
	Img,
	OffthreadVideo,
	Sequence,
	interpolate,
	staticFile,
	useCurrentFrame,
} from 'remotion';
import type { StoryProps, StoryScene } from './types';

const COLORS = {
	carbon: '#121512',
	blood: '#a65739',
	ash: '#e5e2d6',
};

function asset(path: string) {
	return staticFile(path);
}

function SceneVisual({
	scene,
	durationInFrames,
}: {
	scene: StoryScene;
	durationInFrames: number;
}) {
	const frame = useCurrentFrame();
	const scale = interpolate(frame, [0, durationInFrames], [1, 1.06], {
		extrapolateRight: 'clamp',
	});

	return (
		<AbsoluteFill style={{ backgroundColor: COLORS.carbon, overflow: 'hidden' }}>
			<Img
				src={asset(scene.stillSrc)}
				style={{
					width: '100%',
					height: '100%',
					objectFit: 'cover',
					transform: `scale(${scale})`,
				}}
			/>
			{scene.clipSrc ? (
				<Sequence from={0} durationInFrames={Math.min(durationInFrames, 180)} layout="none">
					<OffthreadVideo
						src={asset(scene.clipSrc)}
						muted
						style={{
							position: 'absolute',
							inset: 0,
							width: '100%',
							height: '100%',
							objectFit: 'cover',
							transform: `scale(${scale})`,
						}}
					/>
				</Sequence>
			) : null}
			<div
				style={{
					position: 'absolute',
					inset: 0,
					background:
						'linear-gradient(180deg, rgba(18,21,18,0.55) 0%, rgba(18,21,18,0.12) 28%, rgba(18,21,18,0.2) 68%, rgba(18,21,18,0.72) 100%)',
				}}
			/>
		</AbsoluteFill>
	);
}

function Kicker({ series, place }: { series: string; place: string }) {
	return (
		<div
			style={{
				position: 'absolute',
				top: 64,
				left: 72,
				right: 72,
				color: COLORS.blood,
				fontFamily: 'IBM Plex Mono, ui-monospace, monospace',
				fontSize: 28,
				letterSpacing: '0.14em',
				textTransform: 'uppercase',
			}}
		>
			{series} · {place}
		</div>
	);
}

function TitleCard({ title }: { title: string }) {
	return (
		<div
			style={{
				position: 'absolute',
				left: 72,
				right: 72,
				bottom: 96,
				color: COLORS.ash,
				fontFamily: 'Oswald, sans-serif',
				fontWeight: 500,
				fontSize: 72,
				letterSpacing: '0.04em',
				lineHeight: 1.05,
				textTransform: 'uppercase',
			}}
		>
			{title}
		</div>
	);
}

function Caption({ text }: { text: string }) {
	return (
		<div
			style={{
				position: 'absolute',
				left: 72,
				right: 72,
				bottom: 72,
				color: COLORS.ash,
				fontFamily: 'Source Serif 4, Georgia, serif',
				fontSize: 34,
				lineHeight: 1.35,
				maxWidth: 1400,
				textShadow: '0 2px 18px rgba(18,21,18,0.85)',
			}}
		>
			{text}
		</div>
	);
}

export const StoryVideo: React.FC<StoryProps> = ({
	title,
	series,
	place,
	scenes,
}) => {
	let cursor = 0;

	return (
		<AbsoluteFill style={{ backgroundColor: COLORS.carbon }}>
			{scenes.map((scene, index) => {
				const from = cursor;
				cursor += scene.durationInFrames;
				const isFirst = index === 0;
				const isLast = index === scenes.length - 1;

				return (
					<Sequence
						key={scene.id}
						from={from}
						durationInFrames={scene.durationInFrames}
						name={scene.id}
					>
						<SceneVisual scene={scene} durationInFrames={scene.durationInFrames} />
						{isFirst && <Kicker series={series} place={place} />}
						{isLast ? <TitleCard title={title} /> : <Caption text={scene.line} />}
						<Audio src={asset(scene.voiceSrc)} />
					</Sequence>
				);
			})}
		</AbsoluteFill>
	);
};
