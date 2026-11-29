import { expect, type Locator, type Page } from '@playwright/test';
import { samplePdfPath } from '../support/api';

export interface ImportFormValues {
  supplierName: string;
  referenceDate?: string;
  fileName: string;
}

export class ImportsPage {
  constructor(private readonly page: Page) {}

  async goto(): Promise<void> {
    await this.page.goto('/importacoes');
    await expect(
      this.page.getByRole('heading', { name: 'Importações', level: 2 }),
    ).toBeVisible();
    await expect(this.page.getByText('Carregando importações…')).toBeHidden();
  }

  async submit(values: ImportFormValues): Promise<void> {
    await expect(
      this.page.getByRole('heading', { name: 'Nova importação' }),
    ).toBeVisible();
    await this.page
      .getByLabel('Fornecedor', { exact: true })
      .selectOption({ label: values.supplierName });
    if (values.referenceDate !== undefined) {
      await this.page
        .getByLabel('Data de referência', { exact: true })
        .fill(values.referenceDate);
    }
    await this.page
      .getByLabel('Arquivo PDF', { exact: true })
      .setInputFiles(samplePdfPath(values.fileName));
    await this.page.getByRole('button', { name: 'Importar' }).click();
  }

  alert(): Locator {
    return this.page.getByRole('alert');
  }

  originalImportLink(): Locator {
    return this.page.getByRole('link', { name: 'Ver importação original' });
  }

  async openImport(fileName: string): Promise<void> {
    await this.page.getByRole('link', { name: `Abrir ${fileName}` }).click();
  }
}
