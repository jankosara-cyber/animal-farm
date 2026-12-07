import React from 'react';
import { Composition } from 'remotion';
import { StoryVideo } from './StoryVideo';
import type { StoryProps } from './types';

const FPS = 30;
const WIDTH = 1920;
const HEIGHT = 1080;

const emptyProps: StoryProps = {
	title: '',
	series: '',
	place: '',
	scenes: [],
};

export const RemotionRoot: React.FC = () => {
	return (
		<>
			<Composition
				id="StoryVideo"
				component={StoryVideo}
				durationInFrames={30}
				fps={FPS}
				width={WIDTH}
				height={HEIGHT}
				defaultProps={emptyProps}
				calculateMetadata={({ props }) => {
					const durationInFrames = Math.max(
						1,
						props.scenes.reduce((sum, scene) => sum + scene.durationInFrames, 0),
					);
					return {
						durationInFrames,
						fps: FPS,
						width: WIDTH,
						height: HEIGHT,
						props,
					};
				}}
			/>
		</>
	);
};
