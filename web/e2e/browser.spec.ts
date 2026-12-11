import { expect, test, type Page } from '@playwright/test';

const API = 'http://localhost:4100';

const address = (page: Page) => page.getByRole('combobox', { name: 'Address', exact: true });
const site = (page: Page) => page.frameLocator('iframe').first();
const back = (page: Page) => page.getByRole('button', { name: 'Back', exact: true });
const forward = (page: Page) => page.getByRole('button', { name: 'Forward', exact: true });

async function start(page: Page, person: string, u = 'about:home') {
  await page.goto(`/?as=${person}&u=${encodeURIComponent(u)}`);
  await expect(address(page)).toHaveValue(u);
}

async function type(page: Page, where: string) {
  await address(page).fill(where);
  await address(page).press('Enter');
}

async function follow(page: Page, href: string) {
  await site(page).locator(`a[data-sw-href="${href}"]`).first().click();
  await expect(address(page)).toHaveValue(href);
}

async function frameScrollY(page: Page) {
  return site(page).locator('html').evaluate(() => window.scrollY);
}

test('back and forward walk a trail, and going somewhere new loses forward', async ({ page }) => {
  await start(page, 'ada', 'the-index.zz');
  await expect(back(page)).toBeDisabled();

  await follow(page, 'tidepool.zz');
  await follow(page, 'kelp-forest.zz');
  await follow(page, 'foghorn.zz');

  await back(page).click();
  await expect(address(page)).toHaveValue('kelp-forest.zz');
  await back(page).click();
  await expect(address(page)).toHaveValue('tidepool.zz');
  await expect(forward(page)).toBeEnabled();

  await forward(page).click();
  await expect(address(page)).toHaveValue('kelp-forest.zz');

  // the browser's own buttons move through the same history
  await page.goBack();
  await expect(address(page)).toHaveValue('tidepool.zz');

  // a new page from the middle: foghorn and kelp-forest are gone from forward
  await follow(page, 'lighthouse.zz');
  await expect(forward(page)).toBeDisabled();
  await back(page).click();
  await expect(address(page)).toHaveValue('tidepool.zz');
  await forward(page).click();
  await expect(address(page)).toHaveValue('lighthouse.zz');
  await expect(forward(page)).toBeDisabled();
});

test('a page gone back to comes back where it was scrolled', async ({ page }) => {
  await start(page, 'ada', 'tidepool.zz');
  await expect(site(page).locator('h1')).toBeVisible();
  await page.locator('iframe').hover();
  await page.mouse.wheel(0, 600);
  await expect.poll(() => frameScrollY(page)).toBeGreaterThan(300);
  const y = await frameScrollY(page);
  await page.waitForTimeout(300); // let the frame report it

  await type(page, 'foghorn.zz');
  await expect(address(page)).toHaveValue('foghorn.zz');
  await back(page).click();

  await expect(address(page)).toHaveValue('tidepool.zz');
  await expect.poll(() => frameScrollY(page)).toBe(y);

  // and survives a reload of the whole tab
  await page.reload();
  await expect(address(page)).toHaveValue('tidepool.zz');
  await expect.poll(() => frameScrollY(page)).toBe(y);
});

test('a page gone back to is the revision that was left, reload shows the new one', async ({ page, request }) => {
  const publish = (html: string) =>
    request.post(`${API}/sites`, { data: { address: 'restore-test.zz', authorId: 'ada', html } });
  expect((await publish('<h1>First draft</h1><a href="tidepool.zz">pools</a>')).ok()).toBe(true);

  await start(page, 'bram', 'restore-test.zz');
  await expect(site(page).locator('h1')).toHaveText('First draft');
  await follow(page, 'tidepool.zz');

  // the author publishes while we're away
  expect((await publish('<h1>Second thoughts</h1>')).ok()).toBe(true);

  await back(page).click();
  await expect(site(page).locator('h1')).toHaveText('First draft');
  await expect(page.getByText('This is revision 1, the one you were reading.')).toBeVisible();

  await page.getByRole('button', { name: 'Show the latest' }).click();
  await expect(site(page).locator('h1')).toHaveText('Second thoughts');
});

test('search results, history rows and publish drafts are restored too', async ({ page }) => {
  await start(page, 'wren');
  await page.getByRole('searchbox').fill('kelp');
  await page.getByRole('searchbox').press('Enter');
  await expect(address(page)).toHaveValue('about:search?q=kelp');
  const titles = await page.locator('main ol li').allInnerTexts();
  expect(titles.length).toBeGreaterThan(0);

  await page.locator('main ol li button').first().click();
  await back(page).click();
  await expect(address(page)).toHaveValue('about:search?q=kelp');
  expect(await page.locator('main ol li').allInnerTexts()).toEqual(titles);

  await type(page, 'about:publish?address=draft-test.zz');
  const editor = page.getByRole('textbox', { name: 'Page HTML' });
  await editor.fill('<h1>Half written</h1>');
  await page.waitForTimeout(500);
  await back(page).click();
  await expect(address(page)).toHaveValue('about:search?q=kelp');
  await forward(page).click();
  await expect(editor).toHaveValue('<h1>Half written</h1>');
});

test('history is per person and jumps to where you were', async ({ page }) => {
  await start(page, 'sam', 'about:history');
  const rows = page.locator('main ol li button');
  await expect(rows.first()).toBeVisible();
  const first = (await rows.first().locator('.font-mono').last().innerText()).trim();

  await rows.first().click();
  await expect(address(page)).toHaveValue(first);

  // that jump is now the newest visit
  await type(page, 'about:history');
  await expect(rows.first()).toContainText('from history');

  // someone else's history is their own
  await page.getByRole('combobox', { name: 'Browsing as' }).selectOption('ada');
  await expect(page.getByText('Everywhere Ada Okafor has been')).toBeVisible();
  // and going back hands the tab back to Sam
  await back(page).click();
  await expect(page.getByText('Everywhere Sam Achterberg has been')).toBeVisible();
});

test('broken links lead nowhere, and nowhere is a place in the history', async ({ page }) => {
  await start(page, 'otis', 'the-index.zz');
  await follow(page, 'wrecks.zz');
  await expect(page.getByRole('heading', { name: 'Nowhere' })).toBeVisible();
  await expect(page.getByText('Nothing has been published at this address.')).toBeVisible();

  await back(page).click();
  await follow(page, 'Not A Real Address');
  await expect(page.getByText('That isn’t an address.')).toBeVisible();

  await type(page, 'https://example.com');
  await expect(page.getByText('That address is out on the big web.')).toBeVisible();
});

test('a hostile page stays in its frame', async ({ page }) => {
  const dialogs: string[] = [];
  page.on('dialog', (d) => {
    dialogs.push(d.message());
    void d.dismiss();
  });

  await start(page, 'ada', 'escape-room.zz');
  await expect(site(page).locator('h1')).toContainText('Escape Room');
  await expect(page.locator('iframe')).toHaveAttribute('sandbox', 'allow-scripts');

  // only our own bridge script made it into the frame
  await expect(site(page).locator('script')).toHaveCount(1);
  await expect(site(page).locator('form, iframe, object, embed, meta[http-equiv=refresh], base')).toHaveCount(0);

  // the meta refresh would have fired after three seconds
  await page.waitForTimeout(3500);
  expect(dialogs).toEqual([]);
  expect(new URL(page.url()).port).toBe('3100');
  await expect(address(page)).toHaveValue('escape-room.zz');

  // the toolbar is still ours to click
  await expect(page.getByRole('button', { name: 'Home' })).toBeVisible();
  await page.getByRole('button', { name: 'Home' }).click();
  await expect(address(page)).toHaveValue('about:home');
});

test('home catches up with sites published while you were away', async ({ page, request }) => {
  await start(page, 'chioma');
  await expect(page.getByText('fresh-site.zz')).toHaveCount(0);
  await type(page, 'tidepool.zz');
  await expect(address(page)).toHaveValue('tidepool.zz');

  const res = await request.post(`${API}/sites`, {
    data: { address: 'fresh-site.zz', authorId: 'chioma', html: '<h1>Fresh</h1>' },
  });
  expect(res.ok()).toBe(true);

  // back to the home that was left, and it shows the new site without a reload
  await back(page).click();
  await expect(address(page)).toHaveValue('about:home');
  await expect(page.getByText('fresh-site.zz').first()).toBeVisible();
});
