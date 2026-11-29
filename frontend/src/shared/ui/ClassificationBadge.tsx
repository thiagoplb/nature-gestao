import type { Classification } from '../api/types';

const presentation: Record<Classification, { label: string; icon: string }> = {
  INCREASED: { label: 'Aumentou', icon: '▲' },
  DECREASED: { label: 'Diminuiu', icon: '▼' },
  UNCHANGED: { label: 'Sem alteração', icon: '=' },
  NEW: { label: 'Novo', icon: '★' },
  PENDING: { label: 'Pendente', icon: '⚠' },
};

interface ClassificationBadgeProps {
  classification: Classification;
  value?: string | null;
}

export default function ClassificationBadge({
  classification,
  value,
}: ClassificationBadgeProps) {
  const { label, icon } = presentation[classification];
  const accessibleName = value ? `${label} ${value}` : label;

  return (
    <span
      className={`classification classification-${classification.toLowerCase()}`}
      aria-label={accessibleName}
    >
      <span className="classification-icon" aria-hidden="true">
        {icon}
      </span>
      <span className="classification-label">{label}</span>
      {value ? <span className="classification-value">{value}</span> : null}
    </span>
  );
}
