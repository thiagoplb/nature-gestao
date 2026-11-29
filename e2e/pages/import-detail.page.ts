import { expect, type Locator, type Page } from '@playwright/test';

export class ImportDetailPage {
  constructor(private readonly page: Page) {}

  async goto(importId: string): Promise<void> {
    await this.page.goto(`/importacoes/${importId}`);
    await this.expectLoaded();
  }

  async expectLoaded(): Promise<void> {
    await expect(
      this.page.getByRole('heading', { name: 'Importação', level: 2 }),
    ).toBeVisible();
    await expect(this.page.getByText('Carregando importação…')).toBeHidden();
  }

  itemCard(description: string, presentation: string): Locator {
    return this.page
      .getByRole('listitem')
      .filter({
        has: this.page.getByRole('heading', {
          name: description,
          exact: true,
        }),
      })
      .filter({ hasText: `Apresentação: ${presentation}` });
  }

  async acceptSuggestion(card: Locator): Promise<void> {
    await card.getByRole('button', { name: 'Aceitar sugestão' }).click();
    await card.getByRole('button', { name: 'Salvar item' }).click();
  }

  async assignProduct(card: Locator, productName: string): Promise<void> {
    await card
      .getByLabel('Produto', { exact: true })
      .selectOption({ label: productName });
    await card.getByRole('button', { name: 'Salvar item' }).click();
  }

  async fillPrice(card: Locator, price: string): Promise<void> {
    await card.getByLabel('Preço', { exact: true }).fill(price);
  }

  async register(card: Locator): Promise<void> {
    await card.getByRole('button', { name: 'Registrar' }).click();
  }

  async confirm(): Promise<void> {
    await this.page
      .getByRole('button', { name: 'Confirmar importação' })
      .click();
  }

  async expectStatus(status: 'Aguardando revisão' | 'Concluída' | 'Concluída com pendências' | 'Falhou'): Promise<void> {
    await expect(this.page.getByText(status, { exact: true })).toBeVisible();
  }

  comparisonRow(description: string | RegExp, presentation: string): Locator {
    return this.page
      .getByRole('row')
      .filter({ hasText: description })
      .filter({
        has: this.page.getByRole('cell', {
          name: presentation,
          exact: true,
        }),
      });
  }

  absentRow(description: string | RegExp, presentation: string): Locator {
    return this.page
      .getByRole('row')
      .filter({ hasText: description })
      .filter({
        has: this.page.getByRole('cell', {
          name: presentation,
          exact: true,
        }),
      });
  }
}
