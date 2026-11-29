export interface Section {
  path: string;
  title: string;
}

export const sections: Section[] = [
  { path: 'produtos', title: 'Produtos' },
  { path: 'fornecedores', title: 'Fornecedores' },
  { path: 'importacoes', title: 'Importações' },
  { path: 'historico', title: 'Histórico de preços' },
];
