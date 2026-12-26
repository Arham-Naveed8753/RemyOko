import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const colour = z.string().regex(/^#[0-9A-F]{6}$/i);

const projects = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/projects' }),
  schema: z.object({
    order: z.number().int(),
    name: z.string(),
    type: z.string(),
    scope: z.string(),
    year: z.number().int(),
    line: z.string(),
    ask: z.string(),
    made: z.string(),
    object: z.string(),
    bg: colour,
    ink: colour,
    alt: colour,
    altInk: colour,
    colours: z.array(z.object({ name: z.string(), hex: colour })),
    typeface: z.object({
      family: z.string(),
      weight: z.number(),
      italic: z.boolean().default(false),
      stretch: z.string().optional(),
      size: z.number(),
      sample: z.string(),
    }),
    // photo is the number in the file name: /img/<project>_<photo>.webp
    shots: z.array(z.object({ photo: z.number().int(), caption: z.string() })),
  }),
});

export const collections = { projects };
