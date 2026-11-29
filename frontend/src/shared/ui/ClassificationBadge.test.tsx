import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { Classification } from '../api/types';
import ClassificationBadge from './ClassificationBadge';

const cases: Array<[Classification, string, string]> = [
  ['INCREASED', 'Aumentou', '▲'],
  ['DECREASED', 'Diminuiu', '▼'],
  ['UNCHANGED', 'Sem alteração', '='],
  ['NEW', 'Novo', '★'],
  ['PENDING', 'Pendente', '⚠'],
];

describe('ClassificationBadge', () => {
  it.each(cases)(
    'shows label and icon for %s',
    (classification, label, icon) => {
      render(<ClassificationBadge classification={classification} />);

      expect(screen.getByText(label)).toBeInTheDocument();
      expect(screen.getByText(icon)).toHaveAttribute('aria-hidden', 'true');
      expect(screen.getByLabelText(label)).toBeInTheDocument();
    },
  );

  it('shows the value and includes it in the accessible name', () => {
    render(
      <ClassificationBadge classification="INCREASED" value="+9,38%" />,
    );

    expect(screen.getByText('+9,38%')).toBeInTheDocument();
    expect(screen.getByLabelText('Aumentou +9,38%')).toBeInTheDocument();
  });
});
