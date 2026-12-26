import vercel from '@astrojs/vercel';
import { defineConfig, envField } from 'astro/config';

export default defineConfig({
  adapter: vercel(),
  env: {
    // optional, so the site still builds without them; the form then says it couldn't send
    schema: Object.fromEntries(['RESEND_API_KEY', 'BRIEF_TO', 'BRIEF_FROM'].map((key) => [
      key, envField.string({ context: 'server', access: 'secret', optional: true }),
    ])),
  },
});
