import { test, expect } from '@playwright/test';

test.describe('Budget Lover E2E', () => {
  test('dashboard loads cleanly with heading, summary cards, and spending breakdown', async ({ page }) => {
    await page.goto('/');

    await expect(page.getByRole('heading', { name: 'Budget Lover' })).toBeVisible();
    await expect(page.getByLabel('Financial Summary')).toBeVisible();
    await expect(page.getByText('Total Income')).toBeVisible();
    await expect(page.getByText('Total Expenses')).toBeVisible();
    await expect(page.getByText('Net Balance')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Spending by Category' })).toBeVisible();
  });

  test('full CRUD, donut analytics, and filter flow', async ({ page }) => {
    const uniqueNote = `E2E Test Coffee ${Date.now()}`;

    await page.goto('/');

    // a. Add an EXPENSE transaction (₱12.50, Dining category, unique note)
    await page.locator('input[name="type"][value="EXPENSE"]').check({ force: true });
    await page.locator('#amount').fill('12.50');

    const categorySelect = page.locator('#category_id');
    const diningOption = await categorySelect.locator('option', { hasText: 'Dining' }).getAttribute('value');
    expect(diningOption).toBeTruthy();
    await categorySelect.selectOption(diningOption);

    await page.locator('#note').fill(uniqueNote);

    await Promise.all([
      page.waitForNavigation({ waitUntil: 'networkidle' }),
      page.locator('#submit-btn').click(),
    ]);

    // b. Verify the new transaction appears in the ledger table with ₱12.50 and the unique note
    const targetRow = page.locator('tr.transaction-row', { hasText: uniqueNote });
    await expect(targetRow).toBeVisible();
    await expect(targetRow).toContainText('₱12.50');
    await expect(targetRow).toContainText('Dining');

    // c. Verify the Donut Chart renders and includes Dining in .donut-legend
    await expect(page.locator('.donut-chart')).toBeVisible();
    await expect(page.locator('.donut-hole')).toBeVisible();
    await expect(page.locator('.donut-legend')).toContainText('Dining');

    // d. Filter by INCOME and verify the expense row disappears and donut card updates accordingly
    await Promise.all([
      page.waitForURL(/\?type=INCOME/),
      page.locator('#filter-type').selectOption('INCOME'),
    ]);

    await expect(page.locator('tr.transaction-row', { hasText: uniqueNote })).toHaveCount(0);
    const incomeRowCount = await page.locator('tr.transaction-row').count();
    if (incomeRowCount > 0) {
      await expect(page.locator('.donut-legend')).toContainText('Remaining Budget');
    } else {
      await expect(page.locator('.breakdown-section')).toContainText(
        'No expense data to display for the current view.'
      );
    }

    // e. Reset filters back to '/', accept confirmation dialog, and delete the test transaction
    await Promise.all([
      page.waitForURL('/'),
      page.locator('.reset-filters-link').click(),
    ]);

    const restoredRow = page.locator('tr.transaction-row', { hasText: uniqueNote });
    await expect(restoredRow).toBeVisible();

    page.once('dialog', (dialog) => dialog.accept());
    await Promise.all([
      page.waitForNavigation({ waitUntil: 'networkidle' }),
      restoredRow.locator('.delete-btn').click(),
    ]);

    // f. Verify the test transaction row is removed from the DOM
    await expect(page.locator('tr.transaction-row', { hasText: uniqueNote })).toHaveCount(0);
  });
});
