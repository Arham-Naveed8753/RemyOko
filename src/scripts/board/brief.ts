// The enquiry form. What was typed stays put until the message has really been sent.
import { actions, isInputError } from 'astro:actions';
import { brief } from '../../data/site';

const form = document.querySelector<HTMLFormElement>('#brief')!;
const problem = document.querySelector<HTMLElement>('#b-err')!;
const failed = document.querySelector<HTMLElement>('#b-failed')!;
const button = form.querySelector<HTMLButtonElement>('.btn')!;
const done = document.querySelector<HTMLElement>('#done')!;
const again = done.querySelector<HTMLButtonElement>('.btn')!;

type Field = keyof typeof brief.missing;
const fields = Object.keys(brief.missing) as Field[];
const input = (field: Field) => form.elements.namedItem(field) as HTMLInputElement | HTMLTextAreaElement;

let sending = false;

/** Marks the fields that need another look, and goes to the first. */
function point(wrong: Field[]) {
  for (const field of fields) input(field).setAttribute('aria-invalid', String(wrong.includes(field)));
  problem.textContent = wrong.length ? brief.missing[wrong[0]] : '';
  if (wrong.length) input(wrong[0]).focus({ preventScroll: true });
}

function setSending(on: boolean) {
  sending = on;
  button.setAttribute('aria-disabled', String(on)); // not `disabled`: that would drop the keyboard focus
  button.firstElementChild!.textContent = on ? 'Sending…' : 'Send message';
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (sending) return;
  failed.hidden = true;
  const wrong = fields.filter((field) => !input(field).value.trim() || !input(field).checkValidity());
  point(wrong);
  if (wrong.length) return;

  setSending(true);
  const message = new FormData(form);
  // offline, the call itself fails instead of answering with an error
  const { error } = await actions.brief(message).catch((error: unknown) => ({ error }));
  setSending(false);

  if (isInputError(error)) {
    const refused = fields.filter((field) => field in error.fields);
    if (refused.length) return point(refused);
  }
  if (error) {
    failed.hidden = false;
    return;
  }
  done.querySelector('h2')!.textContent = `Thanks, ${String(message.get('name')).trim().split(/\s+/)[0]}.`;
  done.querySelector('b')!.textContent = String(message.get('email')).trim();
  input('text').value = '';
  form.hidden = true;
  done.hidden = false;
  again.focus({ preventScroll: true });
});

form.addEventListener('input', ({ target }) => {
  const field = target as HTMLInputElement;
  if (field.getAttribute('aria-invalid') !== 'true' || !field.checkValidity()) return;
  field.setAttribute('aria-invalid', 'false');
  problem.textContent = '';
});

again.addEventListener('click', () => {
  done.hidden = true;
  form.hidden = false;
  input('text').focus({ preventScroll: true });
});
