import { useState } from 'react';
import { ApiError, confirmImport } from '../../shared/api/client';
import type { ImportDetail, ImportItem, Product } from '../../shared/api/types';
import ItemEditor from './ItemEditor';

interface ReviewViewProps {
  detail: ImportDetail;
  products: Product[];
  onItemUpdated: (item: ImportItem) => void;
  onConfirmed: (detail: ImportDetail) => void;
}

export default function ReviewView({
  detail,
  products,
  onItemUpdated,
  onConfirmed,
}: ReviewViewProps) {
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleConfirm() {
    if (confirming) {
      return;
    }

    setConfirming(true);
    setError(null);
    try {
      onConfirmed(await confirmImport(detail.id));
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught.message
          : 'Não foi possível confirmar a importação.',
      );
    } finally {
      setConfirming(false);
    }
  }

  return (
    <section>
      <h3>Revisão dos itens</h3>
      <p>
        Confira os itens extraídos, associe os produtos e corrija os preços
        pendentes antes de confirmar.
      </p>

      <ul className="item-list">
        {detail.items.map((item) => (
          <li key={item.id} className="card">
            <ItemEditor
              importId={detail.id}
              item={item}
              products={products}
              mode="review"
              onItemUpdated={onItemUpdated}
            />
          </li>
        ))}
      </ul>

      {error ? (
        <p className="alert alert-error" role="alert">
          {error}
        </p>
      ) : null}

      <button type="button" onClick={() => void handleConfirm()} disabled={confirming}>
        {confirming ? 'Confirmando…' : 'Confirmar importação'}
      </button>
    </section>
  );
}
