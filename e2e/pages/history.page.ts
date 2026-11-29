import { expect, type Locator, type Page } from '@playwright/test';

export class HistoryPage {
  constructor(private readonly page: Page) {}

  async goto(): Promise<void> {
    await this.page.goto('/historico');
    await expect(
      this.page.getByRole('heading', { name: 'Histórico de preços', level: 2 }),
    ).toBeVisible();
    await expect(this.page.getByText('Carregando histórico…')).toBeHidden();
  }

  async filterProduct(productName: string): Promise<void> {
    await this.page
      .getByLabel('Produto', { exact: true })
      .selectOption({ label: productName });
  }

  async filterSupplier(supplierName: string): Promise<void> {
    await this.page
      .getByLabel('Fornecedor', { exact: true })
      .selectOption({ label: supplierName });
  }

  async filterImport(optionLabel: string): Promise<void> {
    await this.page
      .getByLabel('Importação', { exact: true })
      .selectOption({ label: optionLabel });
  }

  async apply(): Promise<void> {
    await this.page.getByRole('button', { name: 'Filtrar' }).click();
  }

  async clear(): Promise<void> {
    await this.page.getByRole('button', { name: 'Limpar' }).click();
  }

  dataRows(): Locator {
    return this.page.locator('tbody tr');
  }
}
