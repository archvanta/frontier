import { expect, test } from '@playwright/test';

for (const width of [360, 390, 1440]) {
  test(`header switches language and direction at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto('/frontier/');
    const bar = page.locator('.header-bar');
    const group = bar.locator('.header-actions .lang-switch');
    await group.getByRole('button', { name: /Persian/ }).click();
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    const english = group.getByRole('button', { name: /English/ });
    const mark = await bar.locator('.wordmark').boundingBox();
    const control = await group.boundingBox();
    expect(mark && control && (mark.x + mark.width <= control.x || control.x + control.width <= mark.x)).toBeTruthy();
    await expect(page.getByTestId('portfolio-return')).toHaveAttribute('href','/fa/guest/');
    await english.click({ trial:true });
    await english.focus();
    await expect(english).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
    const back = page.getByTestId('portfolio-return');
    await expect(back).toHaveAttribute('href','/guest/');
    await back.click({ trial:true });
    if (width < 768) await bar.locator('.menu-toggle').click();
    const theme = bar.locator('.theme-toggle:visible').first();
    await theme.click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  });
}
