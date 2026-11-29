import { expect, type Locator, type Page } from '@playwright/test';

export interface ProductFormValues {
  code: string;
  name: string;
  category: string | null;
  unit: string;
  purchasePrice?: string;
  salePrice?: string;
  stockCurrent?: string;
  stockMinimum?: string;
}

export class ProductsPage {
  constructor(private readonly page: Page) {}

  async goto(): Promise<void> {
    await this.page.goto('/produtos');
    await expect(
      this.page.getByRole('heading', { name: 'Produtos', level: 2 }),
    ).toBeVisible();
    await expect(this.page.getByText('Carregando produtos…')).toBeHidden();
  }

  async openCreateForm(): Promise<void> {
    await this.page.getByRole('button', { name: 'Novo produto' }).click();
    await expect(
      this.page.getByRole('heading', { name: 'Novo produto' }),
    ).toBeVisible();
  }

  async openEditForm(productName: string): Promise<void> {
    await this.page
      .getByRole('button', { name: `Editar ${productName}` })
      .click();
    await expect(
      this.page.getByRole('heading', { name: 'Editar produto' }),
    ).toBeVisible();
  }

  async fillForm(values: ProductFormValues): Promise<void> {
    await this.field('Código').fill(values.code);
    await this.field('Nome').fill(values.name);
    if (values.category !== null) {
      await this.field('Categoria').fill(values.category);
    }
    await this.field('Unidade').fill(values.unit);
    if (values.purchasePrice !== undefined) {
      await this.field('Preço de compra').fill(values.purchasePrice);
    }
    if (values.salePrice !== undefined) {
      await this.field('Preço de venda').fill(values.salePrice);
    }
    if (values.stockCurrent !== undefined) {
      await this.field('Estoque atual').fill(values.stockCurrent);
    }
    if (values.stockMinimum !== undefined) {
      await this.field('Estoque mínimo').fill(values.stockMinimum);
    }
  }

  async save(): Promise<void> {
    await this.page.getByRole('button', { name: 'Salvar' }).click();
  }

  async cancel(): Promise<void> {
    await this.page.getByRole('button', { name: 'Cancelar' }).click();
  }

  async search(term: string): Promise<void> {
    await this.field('Buscar').fill(term);
    await this.page.getByRole('button', { name: 'Buscar' }).click();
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
