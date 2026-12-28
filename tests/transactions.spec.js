import { test, expect } from '@playwright/test';

test.describe('Budget Lover E2E', () => {
  test('dashboard loads cleanly with favicon, heading, summary cards, and spending breakdown', async ({ page }) => {
    await page.goto('/');

    const faviconHref = await page.locator('link[rel="icon"]').getAttribute('href');
    expect(faviconHref).toContain('data:image/svg+xml');
    expect(faviconHref).toContain('💰');

    await expect(page.getByRole('heading', { name: 'Budget Lover' })).toBeVisible();
    await expect(page.getByLabel('Financial Summary')).toBeVisible();
    await expect(page.getByText('Total Income')).toBeVisible();
    await expect(page.getByText('Total Expenses')).toBeVisible();
    await expect(page.getByText('Net Balance')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Spending by Category' })).toBeVisible();
  });

  test('full transaction CRUD, edit modal, donut analytics, filter, and custom confirm modal', async ({ page }) => {
    const nativeDialogs = [];
    page.on('dialog', (dialog) => {
      nativeDialogs.push(dialog.message());
      dialog.dismiss();
    });

    const uniqueNote = `E2E Test Coffee ${Date.now()}`;
    const updatedNote = `${uniqueNote} Edited`;

    await page.goto('/');

    // a. Add an EXPENSE transaction (₱12.50, Dining category, unique note)
    await page.locator('input[name="type"][value="EXPENSE"]').check({ force: true });
    await page.locator('#amount').fill('12.50');

    const categorySelect = page.locator('#category_id');
    const diningOption = await categorySelect.locator('option', { hasText: 'Dining' }).getAttribute('value');
    expect(diningOption).toBeTruthy();
    await categorySelect.selectOption(diningOption);

    await page.locator('#note').fill(uniqueNote);

    const [createRes] = await Promise.all([
      page.waitForResponse(
        (res) => res.url().endsWith('/api/transactions') && res.request().method() === 'POST'
      ),
      page.locator('#submit-btn').click(),
    ]);
    expect(createRes.status()).toBe(201);

    // b. Verify the new transaction appears in the ledger table with ₱12.50 and the unique note
    const targetRow = page.locator('tr.transaction-row', { hasText: uniqueNote });
    await expect(targetRow).toBeVisible();
    await expect(targetRow).toContainText('₱12.50');
    await expect(targetRow).toContainText('Dining');

    // c. Edit the transaction via the Edit modal (change amount to ₱25.00 and update note)
    await targetRow.locator('.edit-btn').click();
    const editDialog = page.locator('#edit-transaction-dialog');
    await expect(editDialog).toBeVisible();

    await page.locator('#edit-amount').fill('25.00');
    await page.locator('#edit-note').fill(updatedNote);

    const [editRes] = await Promise.all([
      page.waitForResponse(
        (res) => res.url().includes('/api/transactions/') && res.request().method() === 'PATCH'
      ),
      page.locator('#edit-save-btn').click(),
    ]);
    expect(editRes.status()).toBe(200);

    const editedRow = page.locator('tr.transaction-row', { hasText: updatedNote });
    await expect(editedRow).toBeVisible();
    await expect(editedRow).toContainText('₱25.00');

    // d. Verify the Donut Chart renders and includes Dining in .donut-legend
    await expect(page.locator('.donut-chart')).toBeVisible();
    await expect(page.locator('.donut-hole')).toBeVisible();
    await expect(page.locator('.donut-legend')).toContainText('Dining');

    // e. Filter by INCOME and verify the expense row disappears and donut card updates accordingly
    await Promise.all([
      page.waitForURL(/\?type=INCOME/),
      page.locator('#filter-type').selectOption('INCOME'),
    ]);

    await expect(page.locator('tr.transaction-row', { hasText: updatedNote })).toHaveCount(0);
    const incomeRowCount = await page.locator('tr.transaction-row').count();
    if (incomeRowCount > 0) {
      await expect(page.locator('.donut-legend')).toContainText('Remaining Budget');
    } else {
      await expect(page.locator('.breakdown-section')).toContainText(
        'No expense data to display for the current view.'
      );
    }

    // f. Reset filters back to '/', cancel first then confirm deletion via custom modal
    await Promise.all([
      page.waitForURL('/'),
      page.locator('.reset-filters-link').click(),
    ]);

    const restoredRow = page.locator('tr.transaction-row', { hasText: updatedNote });
    await expect(restoredRow).toBeVisible();

    // Cancel path keeps row intact
    await restoredRow.locator('.delete-btn').click();
    const confirmDialog = page.locator('#confirm-dialog');
    await expect(confirmDialog).toBeVisible();
    await page.locator('#confirm-cancel-btn').click();
    await expect(confirmDialog).not.toBeVisible();
    await expect(restoredRow).toBeVisible();

    // Confirm path deletes the row
    await restoredRow.locator('.delete-btn').click();
    await expect(confirmDialog).toBeVisible();
    const [deleteRes] = await Promise.all([
      page.waitForResponse(
        (res) => res.url().includes('/api/transactions/') && res.request().method() === 'DELETE'
      ),
      page.locator('#confirm-ok-btn').click(),
    ]);
    expect(deleteRes.status()).toBe(200);

    await expect(page.locator('tr.transaction-row', { hasText: updatedNote })).toHaveCount(0);
    expect(nativeDialogs).toEqual([]);
  });

  test('manage categories modal supports coffee/snacks icons, duplicate conflict, edit, and custom confirm delete', async ({ page }) => {
    const nativeDialogs = [];
    page.on('dialog', (dialog) => {
      nativeDialogs.push(dialog.message());
      dialog.dismiss();
    });

    const catName = `E2E Cafe ${Date.now()}`;
    const renamedCat = `${catName} Snacks`;

    await page.goto('/');

    // Open Manage Categories modal and add category with coffee icon
    await page.locator('#manage-categories-btn').click();
    const catDialog = page.locator('#manage-categories-dialog');
    await expect(catDialog).toBeVisible();

    await page.locator('#new-category-name').fill(catName);
    await page.locator('#new-category-icon').selectOption('coffee');

    const [createRes] = await Promise.all([
      page.waitForResponse(
        (res) => res.url().endsWith('/api/categories') && res.request().method() === 'POST'
      ),
      page.locator('#add-category-btn').click(),
    ]);
    expect(createRes.status()).toBe(201);

    // Wait for reload to finish and re-open modal
    await expect(catDialog).not.toBeVisible();
    await page.locator('#manage-categories-btn').click();
    await expect(catDialog).toBeVisible();

    const createdItemByName = catDialog.locator('.category-manage-item', { hasText: catName });
    await expect(createdItemByName).toBeVisible();
    await expect(createdItemByName).toContainText('☕');
    const catId = await createdItemByName.getAttribute('data-id');
    expect(catId).toBeTruthy();

    const createdItem = catDialog.locator(`.category-manage-item[data-id="${catId}"]`);

    // Duplicate check returns inline 409 error without closing modal
    await page.locator('#new-category-name').fill(catName);
    await page.locator('#new-category-icon').selectOption('coffee');
    const [dupRes] = await Promise.all([
      page.waitForResponse(
        (res) => res.url().endsWith('/api/categories') && res.request().method() === 'POST'
      ),
      page.locator('#add-category-btn').click(),
    ]);
    expect(dupRes.status()).toBe(409);

    await expect(catDialog).toBeVisible();
    await expect(page.locator('#category-modal-alert')).toBeVisible();
    await expect(page.locator('#category-modal-alert')).toContainText('already exists');

    // Inline edit: rename and switch icon to snacks (🍿)
    await createdItem.locator('.cat-edit-btn').click();
    const editNameInput = createdItem.locator('.cat-edit-name');
    await expect(editNameInput).toBeVisible();
    await editNameInput.fill(renamedCat);
    await expect(editNameInput).toHaveValue(renamedCat);
    await createdItem.locator('.cat-edit-icon').selectOption('snacks');

    const [patchRes] = await Promise.all([
      page.waitForResponse(
        (res) => res.url().includes(`/api/categories/${catId}`) && res.request().method() === 'PATCH'
      ),
      createdItem.locator('.cat-save-btn').click(),
    ]);
    expect(patchRes.status()).toBe(200);

    // Wait for reload to finish and re-open modal
    await expect(catDialog).not.toBeVisible();
    await page.locator('#manage-categories-btn').click();
    await expect(catDialog).toBeVisible();

    const renamedItem = catDialog.locator(`.category-manage-item[data-id="${catId}"]`);
    await expect(renamedItem).toBeVisible();
    await expect(renamedItem).toContainText(renamedCat);
    await expect(renamedItem).toContainText('🍿');

    // Delete via custom confirm modal
    await renamedItem.locator('.cat-delete-btn').click();
    const confirmDialog = page.locator('#confirm-dialog');
    await expect(confirmDialog).toBeVisible();
    const [deleteRes] = await Promise.all([
      page.waitForResponse(
        (res) => res.url().includes(`/api/categories/${catId}`) && res.request().method() === 'DELETE'
      ),
      page.locator('#confirm-ok-btn').click(),
    ]);
    expect(deleteRes.status()).toBe(200);

    await expect(catDialog).not.toBeVisible();
    await page.locator('#manage-categories-btn').click();
    await expect(catDialog.locator(`.category-manage-item[data-id="${catId}"]`)).toHaveCount(0);
    expect(nativeDialogs).toEqual([]);
  });
});
