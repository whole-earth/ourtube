import { expect, test } from '@playwright/test';

for (const width of [1360, 375]) {
  test(`Standalone demo at ${width}px uses local images and keeps replies on the page`, async ({
    page,
    baseURL,
  }) => {
    const external = new Set<string>();
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.route('**/*', (route) => {
      const { origin } = new URL(route.request().url());
      if (origin === baseURL) return route.continue();
      external.add(origin);
      return route.abort();
    });
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    await expect(page.getByRole('link', { name: 'Download source' }).first()).toBeVisible();
    const github = page.getByRole('link', { name: 'View on GitHub' });
    await expect(github).toHaveAttribute('href', 'https://github.com/whole-earth/ourtube');
    await expect(github.locator('svg')).toBeVisible();
    const footer = page.getByRole('contentinfo');
    await expect(footer).toContainText(
      'Built in 90 minutes for the Supabase Builder Day hackathon in New York City.',
    );
    await expect(footer.getByRole('link', { name: 'Supabase Builder Day' })).toHaveAttribute(
      'href',
      'https://supabase.com/builderday/city/new-york',
    );
    await expect(page.locator('a[href="/extension.zip"], a[href^="/app"]')).toHaveCount(0);
    const thumbnails = page.locator('#demo img');
    await expect(thumbnails).toHaveCount(4);
    await thumbnails.evaluateAll((images: HTMLImageElement[]) =>
      Promise.all(images.map((image) => image.decode())),
    );
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      width,
    );

    const composer = page.getByRole('textbox');
    await composer.scrollIntoViewIfNeeded();
    const start = await composer.boundingBox();
    for (const text of ['Are you ready?', 'One more question. '.repeat(8)]) {
      await composer.fill(text);
      await composer.press('Enter');
      await expect(page.getByRole('log')).toContainText(text.trim());
      expect(await composer.boundingBox()).toEqual(start);
    }

    await composer.fill('My unsent draft');
    await page.getByRole('button', { name: /Open Watch Party chat/ }).click();
    const dialog = page.getByRole('dialog');
    const input = dialog.getByRole('textbox');
    await expect(input).toBeFocused();
    await expect(input).toHaveValue('My unsent draft');
    await dialog.getByRole('button', { name: 'All messages' }).click();
    await dialog.getByRole('button', { name: /Sam/ }).click();
    await expect(input).toHaveValue('');
    await input.fill('That would look great.');
    await input.press('Enter');
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(composer).toHaveValue('My unsent draft');
    await expect(page.getByRole('button', { name: /Message Sam/ })).toContainText(
      'That would look great.',
    );

    await page.reload();
    await expect(composer).toHaveValue('');
    await expect(page.getByText('That would look great.')).toHaveCount(0);
    expect([...external]).toEqual([]);
    expect(errors).toEqual([]);
  });
}
