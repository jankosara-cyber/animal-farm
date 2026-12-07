export type StoryScene = {
	id: string;
	line: string;
	durationInFrames: number;
	stillSrc: string;
	clipSrc: string | null;
	voiceSrc: string;
};

export type StoryProps = {
	title: string;
	series: string;
	place: string;
	scenes: StoryScene[];
};
