import { expect, test } from '@playwright/test';

// Each test gets a fresh browser context, so it has its own cart cookie and can run
// in parallel with other runs against a shared environment.
test.describe('checkout', () => {
  test('add to cart, review the cart and place an order', async ({ page }) => {
    await page.goto('/');
    const firstCard = page.getByTestId('product-card').first();
    const name = (await firstCard.getByTestId('product-name').textContent())?.trim() ?? '';
    const price = (await firstCard.getByTestId('product-price').textContent())?.trim() ?? '';
    await firstCard.getByRole('link').click();

    await page.getByTestId('add-to-cart').click();

    await expect(page).toHaveURL(/\/cart$/);
    const item = page.getByTestId('cart-item');
    await expect(item).toHaveCount(1);
    await expect(item.getByTestId('cart-item-name')).toHaveText(name);
    await expect(item.getByTestId('cart-item-quantity')).toHaveText('1');
    await expect(page.getByTestId('cart-total')).toHaveText(price);

    await page.getByTestId('place-order').click();

    const confirmation = page.getByTestId('order-confirmation');
    await expect(confirmation).toBeVisible();
    await expect(confirmation.getByTestId('order-id')).not.toBeEmpty();
    await expect(confirmation.getByTestId('order-total')).toHaveText(price);
  });

  test('the cart is empty again after an order', async ({ page }) => {
    await page.goto('/');
    await page.getByTestId('product-card').first().getByRole('link').click();
    await page.getByTestId('add-to-cart').click();
    await expect(page.getByTestId('cart-item')).toHaveCount(1);
    await page.getByTestId('place-order').click();
    await expect(page.getByTestId('order-confirmation')).toBeVisible();

    await page.goto('/cart');

    await expect(page.getByTestId('cart-empty')).toBeVisible();
  });
});
