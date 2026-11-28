import { expect, test } from '@playwright/test';

test.describe('catalog', { tag: '@smoke' }, () => {
  test('lists products', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Catalog' })).toBeVisible();
    const cards = page.getByTestId('product-card');
    await expect(cards.first()).toBeVisible();
    expect(await cards.count()).toBeGreaterThan(0);
    await expect(cards.first().getByTestId('product-price')).toHaveText(/^\$\d+\.\d{2}$/);
  });

  test('product page renders', async ({ page }) => {
    await page.goto('/');
    const firstCard = page.getByTestId('product-card').first();
    const name = (await firstCard.getByTestId('product-name').textContent())?.trim() ?? '';
    expect(name).not.toBe('');

    await firstCard.getByRole('link').click();

    await expect(page).toHaveURL(/\/products\/[^/]+$/);
    await expect(page.getByTestId('product-name')).toHaveText(name);
    await expect(page.getByTestId('add-to-cart')).toBeEnabled();
  });

  test('health endpoint reports ok', async ({ request }) => {
    const response = await request.get('/api/health');
    expect(response.ok()).toBe(true);
    expect(await response.json()).toEqual({ status: 'ok' });
  });
});
