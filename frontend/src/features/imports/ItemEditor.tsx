import { type FormEvent, useState } from 'react';
import {
  patchImportItem,
  resolveImportItem,
} from '../../shared/api/client';
import type { ImportDetail, ImportItem, Product } from '../../shared/api/types';
import {
  formatQuantity,
  parseDecimalInput,
  toDecimalInput,
} from '../../shared/format';
import Field from '../../shared/ui/Field';
import { issueLabels, itemErrorMessage } from './labels';

interface ItemEditorProps {
  importId: string;
  item: ImportItem;
  products: Product[];
  mode: 'review' | 'resolve';
  onItemUpdated: (item: ImportItem) => void;
  onResolved?: (detail: ImportDetail) => void;
}

export default function ItemEditor({
  importId,
  item,
  products,
  mode,
  onItemUpdated,
  onResolved,
}: ItemEditorProps) {
  const [price, setPrice] = useState(() => toDecimalInput(item.price));
  const [productId, setProductId] = useState(
    item.product_id === null ? '' : String(item.product_id),
  );
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const priceFieldId = `item-${item.id}-price`;
  const productFieldId = `item-${item.id}-product`;

  async function saveItem(): Promise<ImportItem | null> {
    setError(null);
    const trimmed = price.trim();
    const parsedPrice = trimmed === '' ? null : parseDecimalInput(trimmed);
    if (trimmed !== '' && parsedPrice === null) {
      setError('Informe um valor válido (ex.: 32,00).');
      return null;
    }

    return patchImportItem(importId, item.id, {
      price: parsedPrice,
      product_id: productId === '' ? null : Number(productId),
    });
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) {
      return;
    }

    setSubmitting(true);
    try {
      const updated = await saveItem();
      if (!updated) {
        return;
      }

      if (mode === 'resolve' && onResolved) {
        if (updated.status !== 'VALID') {
          onItemUpdated(updated);
          setError('Corrija o preço e associe um produto antes de registrar.');
          return;
        }
        onResolved(await resolveImportItem(importId, item.id));
        return;
      }

      onItemUpdated(updated);
    } catch (error) {
      setError(itemErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  }

  async function acceptSuggestion() {
    if (item.suggested_product_id === null) {
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      const updated = await patchImportItem(importId, item.id, {
        product_id: item.suggested_product_id,
      });
      setProductId(String(item.suggested_product_id));
      onItemUpdated(updated);
    } catch (error) {
      setError(itemErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="item-editor">
      <div className="item-header">
        <h4>{item.description}</h4>
        <span className={`status status-${item.status.toLowerCase()}`}>
          {item.status === 'VALID' ? 'Válido' : 'Pendente'}
        </span>
      </div>

      <p className="item-meta">
        Referência {item.supplier_reference ?? '—'} · Linha {item.line_number} ·
        Página {item.page_number} · Quantidade {formatQuantity(item.quantity)}
      </p>
      <p className="item-meta">
        Apresentação: {item.presentation} · Unidade: {item.unit ?? '—'}
      </p>

      {item.issues.length > 0 ? (
        <p className="item-issues">
          Pendências: {item.issues.map((issue) => issueLabels[issue]).join(', ')}
        </p>
      ) : null}

      {item.auto_linked && item.product_name ? (
        <p className="item-hint">
          Associado automaticamente ao produto {item.product_name}.
        </p>
      ) : null}

      {item.suggested_product_id !== null &&
      item.suggested_product_name !== null ? (
        <p className="item-hint">
          Sugestão: {item.suggested_product_name}
          <button
            type="button"
            onClick={() => void acceptSuggestion()}
            disabled={submitting}
          >
            Aceitar sugestão
          </button>
        </p>
      ) : null}

      <form className="item-form" onSubmit={handleSubmit} noValidate>
        {error ? (
          <p className="alert alert-error" role="alert">
            {error}
          </p>
        ) : null}

        <div className="form-grid">
          <Field id={priceFieldId} label="Preço">
            <input
              id={priceFieldId}
              inputMode="decimal"
              value={price}
              onChange={(event) => setPrice(event.target.value)}
            />
          </Field>

          <Field id={productFieldId} label="Produto">
            <select
              id={productFieldId}
              value={productId}
              onChange={(event) => setProductId(event.target.value)}
            >
              <option value="">Sem produto associado</option>
              {products.map((product) => (
                <option key={product.id} value={product.id}>
                  {product.name}
                </option>
              ))}
            </select>
          </Field>
        </div>

        <div className="form-actions">
          <button type="submit" disabled={submitting}>
            {submitting
              ? 'Salvando…'
              : mode === 'resolve'
                ? 'Registrar'
                : 'Salvar item'}
          </button>
        </div>
      </form>
    </div>
  );
}
