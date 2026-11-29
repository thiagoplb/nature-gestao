import { expect, test } from '@playwright/test';
import { HistoryPage } from '../pages/history.page';
import { ImportDetailPage } from '../pages/import-detail.page';
import { ImportsPage } from '../pages/imports.page';
import { ProductsPage } from '../pages/products.page';
import { SuppliersPage } from '../pages/suppliers.page';
import {
  type ImportDetail,
  type ImportItem,
  type Supplier,
  getImportViaApi,
  getLayoutLabel,
  getProductViaApi,
  listImportsViaApi,
  listPriceHistoryViaApi,
  listProductsViaApi,
  listSuppliersViaApi,
} from '../support/api';
import { checkImportLogs } from '../support/logs';

test.describe.configure({ retries: 0 });

function itemByReference(
  detail: ImportDetail,
  reference: string | null,
  presentation: string,
): ImportItem {
  const item = detail.items.find(
    (candidate) =>
      candidate.supplier_reference === reference &&
      candidate.presentation === presentation,
  );
  if (!item) {
    throw new Error(`item ${reference}/${presentation} not found`);
  }
  return item;
}

function itemByDescription(
  detail: ImportDetail,
  description: string,
  presentation: string,
): ImportItem {
  const item = detail.items.find(
    (candidate) =>
      candidate.description === description &&
      candidate.presentation === presentation,
  );
  if (!item) {
    throw new Error(`item ${description}/${presentation} not found`);
  }
  return item;
}

function importIdFromUrl(url: string): string {
  const segments = new URL(url).pathname.split('/');
  return segments[segments.length - 1];
}

test('roteiro E2E completo do §6.2', async ({ page, request }) => {
  test.setTimeout(240_000);

  const imports = new ImportsPage(page);
  const detail = new ImportDetailPage(page);
  const suppliers = new SuppliersPage(page);
  const products = new ProductsPage(page);
  const history = new HistoryPage(page);

  let supplier1: Supplier;
  let supplier2: Supplier;
  let productIds: { acu: number; ado: number; cha: number; cam: number };
  let v1Id: string;
  let v2Id: string;
  let v3Id: string;
  let f2v1Id: string;
  let f2v2Id: string;
  let layoutMismatchId: string;

  await test.step('1. aplicação no ar', async () => {
    const health = await request.get('/api/health');
    expect(health.status()).toBe(200);
    expect(await health.json()).toEqual({ status: 'ok' });

    await page.goto('/produtos');
    await expect(
      page.getByRole('heading', { name: 'Produtos', level: 2 }),
    ).toBeVisible();
  });

  await test.step('2. cadastro dos fornecedores', async () => {
    const layout1 = await getLayoutLabel(request, 'supplier_1_ref_unit_bale');
    const layout2 = await getLayoutLabel(
      request,
      'supplier_2_wholesale_retail',
    );

    await suppliers.goto();
    await suppliers.openCreateForm();
    await suppliers.fillForm({ name: 'Fornecedor 1', layoutLabel: layout1 });
    await suppliers.save();
    await expect(suppliers.status()).toHaveText(
      'Fornecedor criado com sucesso.',
    );
    await expect(suppliers.row('Fornecedor 1')).toContainText(layout1);

    await suppliers.openCreateForm();
    await suppliers.fillForm({ name: 'Fornecedor 2', layoutLabel: layout2 });
    await suppliers.save();
    await expect(suppliers.status()).toHaveText(
      'Fornecedor criado com sucesso.',
    );
    await expect(suppliers.row('Fornecedor 2')).toContainText(layout2);

    await suppliers.openCreateForm();
    await suppliers.fillForm({ name: 'Fornecedor 1', layoutLabel: layout1 });
    await suppliers.save();
    await expect(
      page.getByText('Já existe um fornecedor com este nome.'),
    ).toBeVisible();
    await suppliers.cancel();

    const supplierList = await listSuppliersViaApi(request);
    supplier1 = supplierList.find(
      (candidate) => candidate.name === 'Fornecedor 1',
    ) as Supplier;
    supplier2 = supplierList.find(
      (candidate) => candidate.name === 'Fornecedor 2',
    ) as Supplier;
    expect(supplier1.layout_code).toBe('supplier_1_ref_unit_bale');
    expect(supplier2.layout_code).toBe('supplier_2_wholesale_retail');
  });

  await test.step('3. cadastro dos produtos', async () => {
    await products.goto();

    const created: Array<{
      code: string;
      name: string;
      unit: string;
      salePrice: string;
    }> = [
      {
        code: 'ACU-001',
        name: 'Açúcar de coco',
        unit: 'KG',
        salePrice: '50,00',
      },
      {
        code: 'ADO-001',
        name: 'Adoçante stevia 40g',
        unit: 'UN',
        salePrice: '120,00',
      },
      {
        code: 'CHA-001',
        name: 'Chá de hibisco 100g',
        unit: 'UN',
        salePrice: '25,00',
      },
      {
        code: 'CAM-001',
        name: 'Camomila 50g',
        unit: 'UN',
        salePrice: '22,00',
      },
    ];

    for (const product of created) {
      await products.openCreateForm();
      await products.fillForm({
        code: product.code,
        name: product.name,
        category: null,
        unit: product.unit,
        salePrice: product.salePrice,
      });
      await products.save();
      await expect(products.status()).toHaveText(
        'Produto criado com sucesso.',
      );
    }

    await products.openEditForm('Açúcar de coco');
    await page.getByLabel('Categoria', { exact: true }).fill('Alimentos');
    await products.save();
    await expect(products.status()).toHaveText(
      'Produto atualizado com sucesso.',
    );
    await expect(products.row('ACU-001')).toContainText('Alimentos');

    await products.openCreateForm();
    await products.fillForm({
      code: 'ACU-001',
      name: 'Açúcar de coco duplicado',
      category: null,
      unit: 'KG',
    });
    await products.save();
    await expect(
      page.getByText('Já existe um produto com este código.'),
    ).toBeVisible();
    await products.cancel();

    const productList = await listProductsViaApi(request);
    const byCode = (code: string): number => {
      const found = productList.find((candidate) => candidate.code === code);
      if (!found) {
        throw new Error(`product ${code} not found`);
      }
      return found.id;
    };
    productIds = {
      acu: byCode('ACU-001'),
      ado: byCode('ADO-001'),
      cha: byCode('CHA-001'),
      cam: byCode('CAM-001'),
    };
  });

  await test.step('4. importação do Fornecedor 1 v1 em revisão', async () => {
    await imports.goto();
    await imports.submit({
      supplierName: 'Fornecedor 1',
      referenceDate: '2026-11-01',
      fileName: 'Fornecedor_1.pdf',
    });
    await expect(page).toHaveURL(/\/importacoes\/[0-9a-f-]{36}$/);
    v1Id = importIdFromUrl(page.url());
    await detail.expectLoaded();
    await detail.expectStatus('Aguardando revisão');

    const review = await getImportViaApi(request, v1Id);
    expect(review.status).toBe('AWAITING_REVIEW');
    expect(review.item_count).toBe(4);
    expect(review.items.every((item) => item.status === 'PENDING')).toBe(true);
    expect(
      review.items.every((item) => item.issues.includes('unlinked')),
    ).toBe(true);
    expect(itemByReference(review, '1076', 'UNIDADE').suggested_product_id).toBe(
      productIds.acu,
    );
    expect(itemByReference(review, '1076', 'FARDO').suggested_product_id).toBe(
      productIds.acu,
    );
    expect(
      itemByReference(review, '1077', 'UNIDADE').suggested_product_id,
    ).toBeNull();
    expect(
      itemByReference(review, '1077', 'FARDO').suggested_product_id,
    ).toBeNull();

    await expect(
      detail.itemCard('ACUCAR DE COCO', 'UNIDADE'),
    ).toContainText('Sugestão: Açúcar de coco');
    await expect(detail.itemCard('ACUCAR DE COCO', 'UNIDADE')).toContainText(
      'Sem produto associado',
    );
    await expect(
      detail
        .itemCard('DOCANTE STEVIA COLOR ANDINA 40G', 'UNIDADE')
        .getByText('Sugestão:'),
    ).toHaveCount(0);
  });

  await test.step('5. associação e confirmação da v1', async () => {
    await detail.acceptSuggestion(detail.itemCard('ACUCAR DE COCO', 'UNIDADE'));
    await detail.acceptSuggestion(detail.itemCard('ACUCAR DE COCO', 'FARDO'));
    await detail.assignProduct(
      detail.itemCard('DOCANTE STEVIA COLOR ANDINA 40G', 'UNIDADE'),
      'Adoçante stevia 40g',
    );
    await detail.assignProduct(
      detail.itemCard('DOCANTE STEVIA COLOR ANDINA 40G', 'FARDO'),
      'Adoçante stevia 40g',
    );

    await expect
      .poll(async () => (await getImportViaApi(request, v1Id)).valid_count)
      .toBe(4);

    await detail.confirm();
    await detail.expectStatus('Concluída');

    const confirmed = await getImportViaApi(request, v1Id);
    expect(confirmed.status).toBe('COMPLETED');
    expect(confirmed.items.every((item) => item.recorded)).toBe(true);
    expect(
      confirmed.items.every(
        (item) => item.comparison?.classification === 'NEW',
      ),
    ).toBe(true);
    expect(
      confirmed.items.every(
        (item) => item.comparison?.previous_price === null,
      ),
    ).toBe(true);
    expect(
      confirmed.items.every(
        (item) => item.comparison?.variation_percent === null,
      ),
    ).toBe(true);
  });

  await test.step('6. reimportação do mesmo arquivo', async () => {
    await imports.goto();
    await imports.submit({
      supplierName: 'Fornecedor 1',
      fileName: 'Fornecedor_1.pdf',
    });
    await expect(imports.alert()).toContainText(
      'Este arquivo já foi importado.',
    );
    await expect(imports.originalImportLink()).toHaveAttribute(
      'href',
      `/importacoes/${v1Id}`,
    );

    const attempts = await listImportsViaApi(request, supplier1.id);
    expect(attempts[0].status).toBe('FAILED');
    expect(attempts[0].error_code).toBe('duplicate_file');
    expect(attempts[0].id).not.toBe(v1Id);

    const unchangedHistory = await listPriceHistoryViaApi(request, {
      supplierId: supplier1.id,
    });
    expect(unchangedHistory).toHaveLength(4);
  });

  await test.step('7. data anterior à última importação', async () => {
    await imports.submit({
      supplierName: 'Fornecedor 1',
      referenceDate: '2026-10-01',
      fileName: 'Fornecedor_1_v3.pdf',
    });
    await expect(imports.alert()).toContainText(
      'A data de referência é anterior à última importação do fornecedor.',
    );

    const attempts = await listImportsViaApi(request, supplier1.id);
    expect(attempts[0].status).toBe('FAILED');
    expect(attempts[0].error_code).toBe(
      'reference_date_before_last_import',
    );
  });

  await test.step('8. revisão da v2 do Fornecedor 1', async () => {
    await imports.submit({
      supplierName: 'Fornecedor 1',
      referenceDate: '2026-11-15',
      fileName: 'Fornecedor_1_v2.pdf',
    });
    await expect(page).toHaveURL(/\/importacoes\/[0-9a-f-]{36}$/);
    v2Id = importIdFromUrl(page.url());
    await detail.expectLoaded();

    const review = await getImportViaApi(request, v2Id);
    expect(review.item_count).toBe(8);
    expect(review.items.filter((item) => item.auto_linked)).toHaveLength(4);
    expect(
      review.items
        .filter((item) => item.auto_linked)
        .every((item) => item.status === 'VALID'),
    ).toBe(true);

    const chaUnidade = itemByReference(review, '1078', 'UNIDADE');
    expect(chaUnidade.issues).toContain('unlinked');
    expect(chaUnidade.suggested_product_id).toBe(productIds.cha);

    const chaFardo = itemByReference(review, '1078', 'FARDO');
    expect(chaFardo.issues).toEqual(
      expect.arrayContaining(['missing_price', 'unlinked']),
    );
    expect(chaFardo.suggested_product_id).toBe(productIds.cha);

    for (const presentation of ['UNIDADE', 'FARDO']) {
      const camomila = itemByReference(review, '1079', presentation);
      expect(camomila.issues).toEqual(
        expect.arrayContaining(['zero_price', 'unlinked']),
      );
      expect(camomila.suggested_product_id).toBe(productIds.cam);
    }

    await expect(detail.itemCard('ACUCAR DE COCO', 'UNIDADE')).toContainText(
      'Associado automaticamente ao produto Açúcar de coco.',
    );
    await expect(
      detail.itemCard('CHA DE HIBISCO 100G', 'FARDO'),
    ).toContainText('Preço ausente');
    await expect(detail.itemCard('CAMOMILA 50G', 'UNIDADE')).toContainText(
      'Preço zero',
    );
  });

  await test.step('9. associação da 1078 e confirmação parcial da v2', async () => {
    await detail.acceptSuggestion(
      detail.itemCard('CHA DE HIBISCO 100G', 'UNIDADE'),
    );
    await expect
      .poll(async () => (await getImportViaApi(request, v2Id)).valid_count)
      .toBe(5);

    await detail.confirm();
    await detail.expectStatus('Concluída com pendências');

    const partial = await getImportViaApi(request, v2Id);
    expect(partial.status).toBe('PARTIAL');
    expect(partial.valid_count).toBe(5);
    expect(partial.pending_count).toBe(3);
    expect(partial.absent_items).toHaveLength(0);
  });

  await test.step('10. comparação de preços da v2', async () => {
    const acucarUnidade = detail.comparisonRow(
      /ACUCAR DE COCO|Açúcar de coco/,
      'UNIDADE',
    );
    await expect(acucarUnidade).toContainText('Aumentou');
    await expect(acucarUnidade).toContainText('9,38%');
    await expect(acucarUnidade).toContainText('R$ 35,00');
    await expect(acucarUnidade).toContainText('R$ 32,00');

    const acucarFardo = detail.comparisonRow(
      /ACUCAR DE COCO|Açúcar de coco/,
      'FARDO',
    );
    await expect(acucarFardo).toContainText('Diminuiu');
    await expect(acucarFardo).toContainText('6,25%');
    await expect(acucarFardo).toContainText('R$ 30,00');

    const docanteUnidade = detail.comparisonRow(
      /DOCANTE STEVIA COLOR ANDINA 40G|Adoçante stevia 40g/,
      'UNIDADE',
    );
    await expect(docanteUnidade).toContainText('Sem alteração');
    await expect(docanteUnidade).toContainText('0,00%');

    const docanteFardo = detail.comparisonRow(
      /DOCANTE STEVIA COLOR ANDINA 40G|Adoçante stevia 40g/,
      'FARDO',
    );
    await expect(docanteFardo).toContainText('Sem alteração');

    const novo = detail.comparisonRow(
      /CHA DE HIBISCO 100G|Chá de hibisco 100g/,
      'UNIDADE',
    );
    await expect(novo).toContainText('Novo');
    await expect(novo).toContainText('R$ 14,00');

    await expect(
      detail.itemCard('CHA DE HIBISCO 100G', 'FARDO'),
    ).toContainText('Sem produto associado');
    await expect(detail.itemCard('CAMOMILA 50G', 'FARDO')).toContainText(
      'Preço zero',
    );
    await expect(
      page.getByRole('heading', { name: 'Itens ausentes neste arquivo' }),
    ).toHaveCount(0);

    const comparison = await getImportViaApi(request, v2Id);
    expect(
      itemByReference(comparison, '1076', 'UNIDADE').comparison,
    ).toEqual({
      classification: 'INCREASED',
      previous_price: '32.00',
      current_price: '35.00',
      difference: '3.00',
      variation_percent: '9.38',
    });
    expect(
      itemByReference(comparison, '1076', 'FARDO').comparison
        ?.classification,
    ).toBe('DECREASED');
    expect(
      itemByReference(comparison, '1077', 'UNIDADE').comparison
        ?.classification,
    ).toBe('UNCHANGED');
    expect(
      itemByReference(comparison, '1078', 'UNIDADE').comparison
        ?.classification,
    ).toBe('NEW');
    expect(itemByReference(comparison, '1078', 'FARDO').status).toBe(
      'PENDING',
    );
    expect(
      itemByReference(comparison, '1078', 'FARDO').comparison?.classification,
    ).toBe('PENDING');
    expect(
      itemByReference(comparison, '1078', 'FARDO').comparison?.previous_price,
    ).toBeNull();
    expect(
      itemByReference(comparison, '1078', 'FARDO').comparison
        ?.variation_percent,
    ).toBeNull();
    expect(itemByReference(comparison, '1079', 'UNIDADE').status).toBe(
      'PENDING',
    );
    expect(
      itemByReference(comparison, '1079', 'UNIDADE').comparison?.classification,
    ).toBe('PENDING');
    expect(
      itemByReference(comparison, '1079', 'UNIDADE').comparison
        ?.variation_percent,
    ).toBeNull();
  });

  await test.step('11. resolução da 1079 UNIDADE', async () => {
    const card = detail.itemCard('CAMOMILA 50G', 'UNIDADE');
    await card
      .getByLabel('Produto', { exact: true })
      .selectOption({ label: 'Camomila 50g' });
    await detail.fillPrice(card, '20,00');
    await detail.register(card);

    await expect
      .poll(async () => {
        const current = await getImportViaApi(request, v2Id);
        return current.items.find(
          (item) =>
            item.supplier_reference === '1079' &&
            item.presentation === 'UNIDADE',
        )?.recorded;
      })
      .toBe(true);

    const afterResolve = await getImportViaApi(request, v2Id);
    const resolved = itemByReference(afterResolve, '1079', 'UNIDADE');
    expect(resolved.comparison?.classification).toBe('NEW');
    expect(resolved.comparison?.previous_price).toBeNull();
    expect(afterResolve.valid_count).toBe(6);
    expect(afterResolve.pending_count).toBe(2);
  });

  await test.step('12. v3 com ausentes e sem alteração', async () => {
    await imports.goto();
    await imports.submit({
      supplierName: 'Fornecedor 1',
      referenceDate: '2026-11-29',
      fileName: 'Fornecedor_1_v3.pdf',
    });
    await expect(page).toHaveURL(/\/importacoes\/[0-9a-f-]{36}$/);
    v3Id = importIdFromUrl(page.url());
    await detail.expectLoaded();

    const review = await getImportViaApi(request, v3Id);
    expect(review.item_count).toBe(2);
    expect(
      review.items.every(
        (item) => item.auto_linked && item.status === 'VALID',
      ),
    ).toBe(true);

    await detail.confirm();
    await detail.expectStatus('Concluída');

    const confirmed = await getImportViaApi(request, v3Id);
    expect(
      confirmed.items.every(
        (item) => item.comparison?.classification === 'UNCHANGED',
      ),
    ).toBe(true);
    expect(confirmed.absent_items).toHaveLength(4);

    const absent = (reference: string, presentation: string) => {
      const found = confirmed.absent_items.find(
        (item) =>
          item.supplier_reference === reference &&
          item.presentation === presentation,
      );
      if (!found) {
        throw new Error(`absent item ${reference}/${presentation} not found`);
      }
      return found;
    };
    expect(absent('1077', 'UNIDADE').last_price).toBe('78.00');
    expect(absent('1077', 'FARDO').last_price).toBe('78.00');
    expect(absent('1078', 'UNIDADE').last_price).toBe('14.00');
    expect(absent('1079', 'UNIDADE').last_price).toBe('20.00');

    await expect(
      page.getByRole('heading', { name: 'Itens ausentes neste arquivo' }),
    ).toBeVisible();
    await expect(
      detail.absentRow(
        /DOCANTE STEVIA COLOR ANDINA 40G|Adoçante stevia 40g/,
        'UNIDADE',
      ),
    ).toContainText('R$ 78,00');
    await expect(
      detail.absentRow(
        /CHA DE HIBISCO 100G|Chá de hibisco 100g/,
        'UNIDADE',
      ),
    ).toContainText('R$ 14,00');
    await expect(
      detail.absentRow(/CAMOMILA 50G|Camomila 50g/, 'UNIDADE'),
    ).toContainText('R$ 20,00');
  });

  await test.step('13. resolução da 1078 FARDO na v2', async () => {
    await detail.goto(v2Id);
    await detail.expectStatus('Concluída com pendências');

    const card = detail.itemCard('CHA DE HIBISCO 100G', 'FARDO');
    await card
      .getByLabel('Produto', { exact: true })
      .selectOption({ label: 'Chá de hibisco 100g' });
    await detail.fillPrice(card, '120,00');
    await detail.register(card);

    await expect
      .poll(async () => {
        const current = await getImportViaApi(request, v2Id);
        return current.items.find(
          (item) =>
            item.supplier_reference === '1078' &&
            item.presentation === 'FARDO',
        )?.recorded;
      })
      .toBe(true);

    const afterResolve = await getImportViaApi(request, v2Id);
    expect(itemByReference(afterResolve, '1078', 'FARDO').comparison?.classification).toBe(
      'NEW',
    );
    expect(afterResolve.pending_count).toBe(1);
  });

  await test.step('14. histórico por produto', async () => {
    await history.goto();
    await history.filterProduct('Açúcar de coco');
    await history.apply();
    await expect(history.dataRows()).toHaveCount(6);

    const entries = await listPriceHistoryViaApi(request, {
      productId: productIds.acu,
    });
    expect(entries).toHaveLength(6);
    expect(
      entries
        .filter((entry) => entry.presentation === 'UNIDADE')
        .map((entry) => entry.classification),
    ).toEqual(['UNCHANGED', 'INCREASED', 'NEW']);
    expect(
      entries
        .filter((entry) => entry.presentation === 'FARDO')
        .map((entry) => entry.classification),
    ).toEqual(['UNCHANGED', 'DECREASED', 'NEW']);
    await expect(history.dataRows().filter({ hasText: 'Aumentou' })).toHaveCount(1);
    await expect(history.dataRows().filter({ hasText: 'Diminuiu' })).toHaveCount(1);
    await expect(
      history.dataRows().filter({ hasText: 'Sem alteração' }),
    ).toHaveCount(2);
  });

  await test.step('15. histórico por fornecedor e importação', async () => {
    await history.clear();
    await history.filterSupplier('Fornecedor 1');
    await history.filterImport('Fornecedor_1_v2.pdf — 15/11/2026');
    await history.apply();
    await expect(history.dataRows()).toHaveCount(7);

    const entries = await listPriceHistoryViaApi(request, {
      supplierId: supplier1.id,
      importId: v2Id,
    });
    expect(entries).toHaveLength(7);
  });

  await test.step('16. preço de venda do produto intocado', async () => {
    const product = await getProductViaApi(request, productIds.acu);
    expect(product.sale_price).toBe('50.00');
    await products.goto();
    await expect(products.row('ACU-001')).toContainText('R$ 50,00');
  });

  await test.step('17. layout errado no Fornecedor 1', async () => {
    await imports.goto();
    await imports.submit({
      supplierName: 'Fornecedor 1',
      referenceDate: '2026-11-30',
      fileName: 'Fornecedor_2.pdf',
    });
    await expect(imports.alert()).toContainText(
      'O layout do arquivo não corresponde ao layout do fornecedor.',
    );

    const attempts = await listImportsViaApi(request, supplier1.id);
    layoutMismatchId = attempts[0].id;
    expect(attempts[0].status).toBe('FAILED');
    expect(attempts[0].error_code).toBe('layout_mismatch');
  });

  await test.step('18. importações do Fornecedor 2', async () => {
    await imports.submit({
      supplierName: 'Fornecedor 2',
      referenceDate: '2026-11-01',
      fileName: 'Fornecedor_2.pdf',
    });
    await expect(page).toHaveURL(/\/importacoes\/[0-9a-f-]{36}$/);
    f2v1Id = importIdFromUrl(page.url());
    await detail.expectLoaded();

    const review = await getImportViaApi(request, f2v1Id);
    expect(review.item_count).toBe(4);
    expect(review.items.every((item) => item.status === 'PENDING')).toBe(true);
    expect(
      itemByDescription(review, 'ACUCAR DE COCO', 'ATACADO')
        .suggested_product_id,
    ).toBe(productIds.acu);
    expect(
      itemByDescription(review, 'ACUCAR DE COCO', 'VAREJO')
        .suggested_product_id,
    ).toBe(productIds.acu);
    expect(
      itemByDescription(review, 'DOCANTE STEVIA COLOR ANDINA 40G', 'ATACADO')
        .suggested_product_id,
    ).toBeNull();

    await detail.acceptSuggestion(
      detail.itemCard('ACUCAR DE COCO', 'ATACADO'),
    );
    await detail.acceptSuggestion(detail.itemCard('ACUCAR DE COCO', 'VAREJO'));
    await detail.assignProduct(
      detail.itemCard('DOCANTE STEVIA COLOR ANDINA 40G', 'ATACADO'),
      'Adoçante stevia 40g',
    );
    await detail.assignProduct(
      detail.itemCard('DOCANTE STEVIA COLOR ANDINA 40G', 'VAREJO'),
      'Adoçante stevia 40g',
    );
    await expect
      .poll(async () => (await getImportViaApi(request, f2v1Id)).valid_count)
      .toBe(4);

    await detail.confirm();
    await detail.expectStatus('Concluída');

    const confirmedV1 = await getImportViaApi(request, f2v1Id);
    expect(
      confirmedV1.items.every(
        (item) => item.comparison?.classification === 'NEW',
      ),
    ).toBe(true);

    await imports.goto();
    await imports.submit({
      supplierName: 'Fornecedor 2',
      referenceDate: '2026-11-15',
      fileName: 'Fornecedor_2_v2.pdf',
    });
    await expect(page).toHaveURL(/\/importacoes\/[0-9a-f-]{36}$/);
    f2v2Id = importIdFromUrl(page.url());
    await detail.expectLoaded();

    const reviewV2 = await getImportViaApi(request, f2v2Id);
    expect(reviewV2.item_count).toBe(4);
    expect(reviewV2.items.every((item) => item.auto_linked)).toBe(true);

    await detail.confirm();
    await detail.expectStatus('Concluída');

    const confirmedV2 = await getImportViaApi(request, f2v2Id);
    const atacadoAcucar = itemByDescription(
      confirmedV2,
      'ACUCAR DE COCO',
      'ATACADO',
    ).comparison;
    expect(atacadoAcucar?.classification).toBe('INCREASED');
    expect(atacadoAcucar?.previous_price).toBe('32.00');
    expect(atacadoAcucar?.current_price).toBe('33.00');
    expect(atacadoAcucar?.variation_percent).toBe('3.13');

    const varejoAcucar = itemByDescription(
      confirmedV2,
      'ACUCAR DE COCO',
      'VAREJO',
    ).comparison;
    expect(varejoAcucar?.variation_percent).toBe('6.25');

    const atacadoDocante = itemByDescription(
      confirmedV2,
      'DOCANTE STEVIA COLOR ANDINA 40G',
      'ATACADO',
    ).comparison;
    expect(atacadoDocante?.classification).toBe('UNCHANGED');
    expect(atacadoDocante?.variation_percent).toBe('0.00');

    const varejoDocante = itemByDescription(
      confirmedV2,
      'DOCANTE STEVIA COLOR ANDINA 40G',
      'VAREJO',
    ).comparison;
    expect(varejoDocante?.variation_percent).toBe('2.56');

    await expect(
      detail.comparisonRow(/ACUCAR DE COCO|Açúcar de coco/, 'ATACADO'),
    ).toContainText('3,13%');
    await expect(
      detail.comparisonRow(/ACUCAR DE COCO|Açúcar de coco/, 'VAREJO'),
    ).toContainText('6,25%');
    await expect(
      detail.comparisonRow(
        /DOCANTE STEVIA COLOR ANDINA 40G|Adoçante stevia 40g/,
        'ATACADO',
      ),
    ).toContainText('Sem alteração');
    await expect(
      detail.comparisonRow(
        /DOCANTE STEVIA COLOR ANDINA 40G|Adoçante stevia 40g/,
        'VAREJO',
      ),
    ).toContainText('2,56%');
  });

  await test.step('19. logs de importação', async () => {
    const resolvedLogs = checkImportLogs(v2Id, [
      'import.started',
      'import.extracted',
      'import.confirmed',
      'import.item_resolved',
    ]);
    expect(resolvedLogs.missing_events).toEqual([]);
    expect(resolvedLogs.event_counts['import.item_resolved']).toBe(2);

    const failedLogs = checkImportLogs(layoutMismatchId, ['import.failed'], true);
    expect(failedLogs.missing_events).toEqual([]);
    expect(failedLogs.failed_without_reason).toBe(0);
  });
});
