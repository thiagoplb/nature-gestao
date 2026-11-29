export function formatMoney(value: string | null | undefined): string {
  if (value === null || value === undefined) {
    return '—';
  }
  const negative = value.startsWith('-');
  const amount = Math.abs(Number(value)).toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${negative ? '-' : ''}R$ ${amount}`;
}

export function formatPercent(value: string | null | undefined): string {
  if (value === null || value === undefined) {
    return '—';
  }
  const sign = Number(value) > 0 ? '+' : '';
  return `${sign}${value.replace('.', ',')}%`;
}

export function formatQuantity(value: string | null | undefined): string {
  if (value === null || value === undefined) {
    return '—';
  }
  return value.replace('.', ',');
}

export function formatDate(value: string | null | undefined): string {
  if (value === null || value === undefined) {
    return '—';
  }
  const [year, month, day] = value.slice(0, 10).split('-');
  return `${day}/${month}/${year}`;
}

export function toDecimalInput(value: string | null): string {
  return value === null ? '' : value.replace('.', ',');
}

export function parseDecimalInput(value: string): string | null {
  const trimmed = value
    .trim()
    .replace(/\s/g, '')
    .replace(/^R\$/i, '');

  if (trimmed === '') {
    return null;
  }

  const normalized = trimmed.replace(/\./g, '').replace(',', '.');
  return /^\d+(\.\d{1,3})?$/.test(normalized) ? normalized : null;
}
