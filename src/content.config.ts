import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const logs = defineCollection({
	loader: glob({ base: './src/content/logs', pattern: '**/*.{md,mdx}' }),
	schema: z.object({
		title: z.string(),
		description: z.string(),
		date: z.coerce.date(),
		place: z.string(),
		status: z.enum(['intact', 'partial', 'corrupted']),
		series: z.string().optional(),
		tags: z.array(z.string()).default([]),
	}),
});

export const collections = { logs };
