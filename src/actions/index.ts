import { ActionError, defineAction } from 'astro:actions';
import { BRIEF_FROM, BRIEF_TO, RESEND_API_KEY } from 'astro:env/server';
import { z } from 'astro/zod';
import { Resend } from 'resend';
import { brief } from '../data/site';

const { missing, limits } = brief;

export const server = {
  brief: defineAction({
    accept: 'form',
    input: z.object({
      name: z.string(missing.name).trim().min(1, missing.name).max(limits.name),
      email: z.string(missing.email).trim().max(limits.email).pipe(z.email(missing.email)),
      needs: z.array(z.enum(brief.needs)),
      budget: z.enum(brief.budgets),
      timing: z.enum(brief.timings),
      // forms send a line break as two characters; count it as one, as the browser's limit does
      text: z.string(missing.text).transform((text) => text.replaceAll('\r\n', '\n').trim())
        .pipe(z.string().min(1, missing.text).max(limits.text)),
      trap: z.string().nullish(),
    }),
    handler: async ({ name, email, needs, budget, timing, text, trap }) => {
      if (trap) return; // only bots see this field; let them think it worked

      const failed = (reason: string) => {
        console.error(`Enquiry not sent: ${reason}`); // shows up in the Vercel logs
        return new ActionError({ code: 'INTERNAL_SERVER_ERROR' });
      };
      if (!RESEND_API_KEY || !BRIEF_TO || !BRIEF_FROM) throw failed('RESEND_API_KEY, BRIEF_TO or BRIEF_FROM is not set');

      const { error } = await new Resend(RESEND_API_KEY).emails.send({
        from: BRIEF_FROM,
        to: BRIEF_TO,
        replyTo: email,
        subject: `Project enquiry from ${name.replace(/\s+/g, ' ')}`,
        text: `${text}\n\nWhat I need: ${needs.join(', ') || 'Not sure yet'}\nBudget: ${budget}\nTiming: ${timing}\n\n${name}\n${email}`,
      });
      if (error) throw failed(`${error.name}: ${error.message}`);
    },
  }),
};
