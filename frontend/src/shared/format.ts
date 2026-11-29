export function formatMoney(value: string | null | undefined): string {
  if (value === null || value === undefined) {
    return '—';
  }
  const negative = value.startsWith('-');
  const [integerPart, decimalPart = '00'] = value.replace('-', '').split('.');
  const withThousands = integerPart.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const decimals = decimalPart.padEnd(2, '0').slice(0, 2);
  return `${negative ? '-' : ''}R$ ${withThousands},${decimals}`;
}

export function formatPercent(value: string | null | undefined): string {
  if (value === null || value === undefined) {
    return '—';
  }
  const sign = Number(value) > 0 ? '+' : '';
  return `${sign}${value.replace('.', ',')}%`;
}
