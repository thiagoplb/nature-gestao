import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { getImport, listProducts } from '../../shared/api/client';
import type {
  ImportDetail,
  ImportItem,
  Product,
} from '../../shared/api/types';
import { formatDate } from '../../shared/format';
import { importStatusLabels } from './labels';
import ResultView from './ResultView';
import ReviewView from './ReviewView';

export default function ImportDetailPage() {
  const { id = '' } = useParams();
  const [detail, setDetail] = useState<ImportDetail | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [detailData, productList] = await Promise.all([
        getImport(id),
        listProducts(),
      ]);
      setDetail(detailData);
      setProducts(productList);
    } catch {
      setLoadError('Não foi possível carregar a importação.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  function retry() {
    setLoading(true);
    setLoadError(null);
    void load();
  }

  function handleItemUpdated(updated: ImportItem) {
    setDetail((previous) =>
      previous === null
        ? previous
        : {
            ...previous,
            items: previous.items.map((item) =>
              item.id === updated.id ? updated : item,
            ),
          },
    );
    setNotice('Item atualizado.');
  }

  function handleConfirmed(confirmed: ImportDetail) {
    setDetail(confirmed);
    setNotice('Importação confirmada.');
  }

  function handleResolved(resolved: ImportDetail) {
    setDetail(resolved);
    setNotice('Item registrado.');
  }

  const pendingCount =
    detail === null
      ? 0
      : detail.items.filter((item) => item.status === 'PENDING').length;

  return (
    <section>
      <p>
        <Link to="/importacoes">Voltar para importações</Link>
      </p>
      <h2>Importação</h2>

      {loading ? <p role="status">Carregando importação…</p> : null}

      {loadError ? (
        <div className="alert alert-error" role="alert">
          <p>{loadError}</p>
          <button type="button" onClick={retry}>
            Tentar novamente
          </button>
        </div>
      ) : null}

      {detail !== null ? (
        <>
          <div className="card summary">
            <p>
              <strong>Arquivo:</strong> {detail.file_name}
            </p>
            <p>
              <strong>Fornecedor:</strong> {detail.supplier_name}
            </p>
            <p>
              <strong>Data de referência:</strong>{' '}
              {formatDate(detail.reference_date)}
            </p>
            <p>
              <strong>Status:</strong>{' '}
              <span
                className={`status status-${detail.status.toLowerCase()}`}
              >
                {importStatusLabels[detail.status]}
              </span>
            </p>
            <p>
              <strong>Itens:</strong> {detail.items.length} ·{' '}
              <strong>Pendentes:</strong> {pendingCount}
            </p>
          </div>

          {notice ? (
            <p className="alert alert-success" role="status">
              {notice}
            </p>
          ) : null}

          {detail.status === 'FAILED' ? (
            <div className="alert alert-error" role="alert">
              <p>{detail.error_message ?? 'A importação falhou.'}</p>
            </div>
          ) : null}

          {detail.status === 'AWAITING_REVIEW' ? (
            <ReviewView
              detail={detail}
              products={products}
              onItemUpdated={handleItemUpdated}
              onConfirmed={handleConfirmed}
            />
          ) : null}

          {detail.status === 'COMPLETED' || detail.status === 'PARTIAL' ? (
            <ResultView
              detail={detail}
              products={products}
              onItemUpdated={handleItemUpdated}
              onResolved={handleResolved}
            />
          ) : null}
        </>
      ) : null}
    </section>
  );
}
