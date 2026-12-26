import { expect, test, type Page } from '@playwright/test';
import { expectAt } from './helpers';

const outbox = async (page: Page, replyTo: string) => {
  const sent: Record<string, unknown>[] = await (await page.request.get('http://localhost:4399')).json();
  return sent.filter((email) => email.reply_to === replyTo);
};
const address = () => `sam-${crypto.randomUUID()}@example.com`;
const send = (page: Page) => page.getByRole('button', { name: 'Send message' });
const problem = (page: Page) => page.locator('#b-err');

test.beforeEach(async ({ page }) => {
  await page.goto('/contact');
  await expectAt(page, 'contact');
});

async function fill(page: Page, email: string, text = 'We make bread.\nNobody can read the bag.') {
  await page.getByLabel('Your name').fill('Sam  Vale');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('About the project').fill(text);
}

test('a message arrives with everything in it, and can be answered', async ({ page }) => {
  const email = address();
  await fill(page, email);
  await page.getByLabel('Packaging').check();
  await page.getByLabel('Website').check();
  await page.getByLabel('Budget').selectOption('$5,000 to $15,000');
  await page.getByLabel('Timing').selectOption('Within a month');
  await send(page).click();
  await expect(page.getByRole('heading', { name: 'Thanks, Sam.' })).toBeVisible();
  await expect(page.locator('#done')).toContainText(`Your message has been sent. I’ll reply to ${email}.`);
  expect(await outbox(page, email)).toMatchObject([{
    to: 'owner@example.com',
    subject: 'Project enquiry from Sam Vale',
    text: `We make bread.\nNobody can read the bag.\n\nWhat I need: Packaging, Website\nBudget: $5,000 to $15,000\nTiming: Within a month\n\nSam  Vale\n${email}`,
  }]);

  await page.getByRole('button', { name: 'Write another message' }).click();
  await expect(page.getByLabel('About the project')).toBeFocused();
  await expect(page.getByLabel('About the project')).toHaveValue('');
  await expect(page.getByLabel('Your name')).toHaveValue('Sam  Vale');
});

test('empty and invalid fields each say what is missing', async ({ page }) => {
  await send(page).click();
  await expect(problem(page)).toHaveText('Add your name.');
  await expect(page.getByLabel('Your name')).toBeFocused();
  await expect(page.locator('#brief [aria-invalid="true"]')).toHaveCount(3);
  await page.getByLabel('Your name').fill('Sam');
  await expect(problem(page)).toHaveText('');
  await page.getByLabel('Email').fill('sam at example');
  await send(page).click();
  await expect(problem(page)).toHaveText('Add an email I can reply to.');
  await page.getByLabel('Email').fill('sam@example'); // fine by the browser, refused by the server
  await page.getByLabel('About the project').fill('Bread');
  await send(page).click();
  await expect(problem(page)).toHaveText('Add an email I can reply to.');
  await expect(page.getByLabel('Email')).toBeFocused();
  await page.getByLabel('About the project').fill('   ');
  await page.getByLabel('Email').fill('sam@example.com');
  await send(page).click();
  await expect(problem(page)).toHaveText('Tell me a little about the project.');
});

for (const offline of [false, true]) {
  test(`when ${offline ? 'the connection drops' : 'sending fails'}, nothing typed is lost`, async ({ page, context }) => {
    const email = address();
    await fill(page, email, 'please fail');
    await context.setOffline(offline);
    await send(page).click();
    const failed = page.locator('#b-failed');
    await expect(failed).toContainText('Your message didn’t send. Try again, or write to arhamnaveed8753@gmail.com.');
    await expect(failed).toBeInViewport({ ratio: 0.99 });
    await expect(page.getByLabel('About the project')).toHaveValue('please fail');
    await context.setOffline(false);
    await page.getByLabel('About the project').fill('Second try');
    await send(page).click();
    await expect(page.locator('#done')).toBeVisible();
    expect(await outbox(page, email)).toHaveLength(1);
  });
}

test('pressing send twice sends once', async ({ page }) => {
  const email = address();
  await fill(page, email);
  await page.locator('#brief .btn').evaluate((button: HTMLButtonElement) => { button.click(); button.click(); });
  await expect(page.locator('#done')).toBeVisible();
  expect(await outbox(page, email)).toHaveLength(1);
});

test('a bot that fills the hidden field sends nothing', async ({ page }) => {
  const email = address();
  await fill(page, email);
  await page.locator('[name="trap"]').evaluate((field: HTMLInputElement) => { field.value = 'https://spam.example'; });
  await send(page).click();
  await expect(page.locator('#done')).toBeVisible();
  expect(await outbox(page, email)).toHaveLength(0);
});

test('the server checks for itself', async ({ page, baseURL }) => {
  const post = (form: Record<string, string>, origin = baseURL!) =>
    page.request.post('/_actions/brief', { form, headers: { origin, accept: 'application/json' } });
  const good = { name: 'Sam', email: address(), budget: 'Not sure yet', timing: 'No fixed date', text: 'Hello' };
  expect((await post({ ...good, name: ' ' })).status()).toBe(400);
  expect((await post({ ...good, email: 'nope' })).status()).toBe(400);
  expect((await post({ ...good, budget: 'Free' })).status()).toBe(400);
  expect((await post({ ...good, text: 'x'.repeat(5001) })).status()).toBe(400);
  expect((await post(good, 'https://elsewhere.example')).status()).toBe(403);
  expect(await outbox(page, good.email)).toHaveLength(0);
  // a line break counts once, as it does in the browser
  expect((await post({ ...good, email: address(), text: 'a\r\n'.repeat(2400) })).status()).toBe(204);
});
