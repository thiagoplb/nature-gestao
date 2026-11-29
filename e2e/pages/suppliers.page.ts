import { expect, type Locator, type Page } from '@playwright/test';

export interface SupplierFormValues {
  name: string;
  taxId?: string;
  layoutLabel: string;
}

export class SuppliersPage {
  constructor(private readonly page: Page) {}

  async goto(): Promise<void> {
    await this.page.goto('/fornecedores');
    await expect(
      this.page.getByRole('heading', { name: 'Fornecedores', level: 2 }),
    ).toBeVisible();
    await expect(this.page.getByText('Carregando fornecedores…')).toBeHidden();
  }

  async openCreateForm(): Promise<void> {
    await this.page.getByRole('button', { name: 'Novo fornecedor' }).click();
    await expect(
      this.page.getByRole('heading', { name: 'Novo fornecedor' }),
    ).toBeVisible();
  }

  async fillForm(values: SupplierFormValues): Promise<void> {
    await this.field('Nome').fill(values.name);
    if (values.taxId !== undefined) {
      await this.field('CNPJ').fill(values.taxId);
    }
    await this.field('Layout').selectOption({ label: values.layoutLabel });
  }

  async save(): Promise<void> {
    await this.page.getByRole('button', { name: 'Salvar' }).click();
  }

  async cancel(): Promise<void> {
    await this.page.getByRole('button', { name: 'Cancelar' }).click();
  }

  status(): Locator {
    return this.page.getByRole('status');
  }

  row(query: string): Locator {
    return this.page.getByRole('row').filter({ hasText: query });
  }

  private field(label: string): Locator {
    return this.page.getByLabel(label, { exact: true });
  }
}
