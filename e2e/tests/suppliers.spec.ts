import { expect, test } from '@playwright/test';
import { SuppliersPage } from '../pages/suppliers.page';
import { createSupplierViaApi, getLayoutLabel } from '../support/api';
import { buildSupplierInput } from '../support/data';

test.describe('suppliers', () => {
  let suppliers: SuppliersPage;

  test.beforeEach(async ({ page }) => {
    suppliers = new SuppliersPage(page);
    await suppliers.goto();
  });

  test('creates a supplier with the unit and bale layout', async ({
    request,
  }) => {
    const input = buildSupplierInput({
      layout_code: 'supplier_1_ref_unit_bale',
      tax_id: '12.345.678/0001-90',
    });
    const layoutLabel = await getLayoutLabel(request, input.layout_code);

    await suppliers.openCreateForm();
    await suppliers.fillForm({
      name: input.name,
      taxId: input.tax_id ?? undefined,
      layoutLabel,
    });
    await suppliers.save();

    await expect(suppliers.status()).toHaveText(
      'Fornecedor criado com sucesso.',
    );
    const row = suppliers.row(input.name);
    await expect(row).toContainText('12.345.678/0001-90');
    await expect(row).toContainText(layoutLabel);
  });

  test('creates a supplier with the wholesale and retail layout', async ({
    request,
  }) => {
    const input = buildSupplierInput({
      layout_code: 'supplier_2_wholesale_retail',
    });
    const layoutLabel = await getLayoutLabel(request, input.layout_code);

    await suppliers.openCreateForm();
    await suppliers.fillForm({ name: input.name, layoutLabel });
    await suppliers.save();

    await expect(suppliers.status()).toHaveText(
      'Fornecedor criado com sucesso.',
    );
    await expect(suppliers.row(input.name)).toContainText(layoutLabel);
  });

  test('rejects a duplicated supplier name', async ({ page, request }) => {
    const existing = buildSupplierInput();
    await createSupplierViaApi(request, existing);
    const layoutLabel = await getLayoutLabel(request, existing.layout_code);
    await suppliers.goto();

    await suppliers.openCreateForm();
    await suppliers.fillForm({
      name: existing.name,
      layoutLabel,
    });
    await suppliers.save();

    await expect(
      page.getByText('Já existe um fornecedor com este nome.'),
    ).toBeVisible();
    await expect(suppliers.row(existing.name)).toHaveCount(1);
  });
});
