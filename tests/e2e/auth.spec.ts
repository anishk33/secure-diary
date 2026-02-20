import { test, expect } from '@playwright/test';

test.describe('Authentication Flow', () => {
  test('should complete signup and sign in flow', async ({ page }) => {
    // 1. Sign Up
    await page.goto('/signup');

    await page.fill('input[type="email"]', 'test@example.com');
    await page.fill('input[type="password"]', 'SecurePassword123!');

    await page.click('button[type="submit"]');

    // Wait for redirect to dashboard
    await page.waitForURL('**/', { timeout: 10000 });
    await expect(page).toHaveURL(/\/$/);

    // 2. Log Out (to test login)
    await page.goto('/login');
    await page.evaluate(() => {
      localStorage.clear();
      window.location.href = '/login';
    });

    await page.waitForURL('**/login');

    // 3. Sign In
    await page.fill('input[id="email"]', 'test@example.com');
    await page.fill('input[id="password"]', 'SecurePassword123!');

    await page.click('button:has-text("Sign In")');

    // Should redirect to dashboard
    await page.waitForURL('**/', { timeout: 10000 });
    await expect(page).toHaveURL(/\/$/);
  });
});
