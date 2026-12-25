import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const schema = z.object({ title: z.string() });

export const collections = {
  posts: defineCollection({ loader: glob({ pattern: '*.md', base: './src/content/posts' }), schema }),
  pages: defineCollection({ loader: glob({ pattern: '*.md', base: './src/content/pages' }), schema }),
};
