import { expect, test } from '@playwright/test';
import { ProductsPage } from '../pages/products.page';
import { createProductViaApi, uniqueToken } from '../support/api';
import { buildProductInput } from '../support/data';

test.describe('products', () => {
  let products: ProductsPage;

  test.beforeEach(async ({ page }) => {
    products = new ProductsPage(page);
    await products.goto();
  });

  test('creates a product and lists it', async ({ page }) => {
    const input = buildProductInput({ category: 'Alimentos' });

    await products.openCreateForm();
    await products.fillForm({
      code: input.code,
      name: input.name,
      category: 'Alimentos',
      unit: 'KG',
      purchasePrice: '32,00',
      salePrice: '50,00',
    });
    await products.save();

    await expect(products.status()).toHaveText('Produto criado com sucesso.');
    const row = products.row(input.code);
    await expect(row).toContainText(input.name);
    await expect(row).toContainText('R$ 32,00');
    await expect(row).toContainText('R$ 50,00');
    await expect(row).toContainText('Ativo');
    await expect(
      page.getByRole('button', { name: `Editar ${input.name}` }),
    ).toBeVisible();
  });

  test('edits the category of a product', async ({ page, request }) => {
    const input = buildProductInput({ category: 'Alimentos' });
    await createProductViaApi(request, input);
    await products.goto();

    await products.openEditForm(input.name);
    await page.getByLabel('Categoria', { exact: true }).fill('Bebidas');
    await products.save();

    await expect(products.status()).toHaveText(
      'Produto atualizado com sucesso.',
    );
    await page.reload();
    await expect(products.row(input.code)).toContainText('Bebidas');
  });

  test('rejects a duplicated product code', async ({ page, request }) => {
    const existing = buildProductInput();
    await createProductViaApi(request, existing);
    const duplicateName = `Produto ${uniqueToken('dup')}`;

    await products.openCreateForm();
    await products.fillForm({
      code: existing.code,
      name: duplicateName,
      category: null,
      unit: 'KG',
    });
    await products.save();

    await expect(
      page.getByText('Já existe um produto com este código.'),
    ).toBeVisible();
    await expect(products.row(duplicateName)).toHaveCount(0);
  });

  test('searches products by code', async ({ page, request }) => {
    const target = buildProductInput();
    const other = buildProductInput();
    await createProductViaApi(request, target);
    await createProductViaApi(request, other);

    await products.search(target.code);
    await expect(products.row(target.code)).toBeVisible();
    await expect(products.row(other.code)).toHaveCount(0);

    await products.search(`nao-existe-${uniqueToken('busca')}`);
    await expect(
      page.getByText('Nenhum produto encontrado para a busca.'),
    ).toBeVisible();
  });
});
