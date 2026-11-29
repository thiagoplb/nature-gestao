import { type FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import {
  listImports,
  listPriceHistory,
  listProducts,
  listSuppliers,
} from '../../shared/api/client';
import type {
  ImportSummary,
  PriceHistoryEntry,
  Product,
  Supplier,
} from '../../shared/api/types';
import { formatDate, formatMoney, formatPercent } from '../../shared/format';
import ClassificationBadge from '../../shared/ui/ClassificationBadge';

export default function HistoryPage() {
  const [entries, setEntries] = useState<PriceHistoryEntry[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [imports, setImports] = useState<ImportSummary[]>([]);
  const [productId, setProductId] = useState('');
  const [supplierId, setSupplierId] = useState('');
  const [importId, setImportId] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const requestId = useRef(0);

  const loadInitial = useCallback(async () => {
    const currentRequest = requestId.current + 1;
    requestId.current = currentRequest;
    try {
      const [productList, supplierList, importList, entryList] =
        await Promise.all([
          listProducts(),
          listSuppliers(),
          listImports(),
          listPriceHistory(),
        ]);
      setProducts(productList);
      setSuppliers(supplierList);
      setImports(importList);
      if (currentRequest === requestId.current) {
        setEntries(entryList);
      }
    } catch {
      if (currentRequest === requestId.current) {
        setLoadError('Não foi possível carregar o histórico.');
      }
    } finally {
      if (currentRequest === requestId.current) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadInitial();
  }, [loadInitial]);

  async function loadHistory(filters: {
    productId?: number;
    supplierId?: number;
    importId?: string;
  }) {
    const currentRequest = requestId.current + 1;
    requestId.current = currentRequest;
    setLoading(true);
    setLoadError(null);
    try {
      const result = await listPriceHistory(filters);
      if (currentRequest === requestId.current) {
        setEntries(result);
      }
    } catch {
      if (currentRequest === requestId.current) {
        setLoadError('Não foi possível carregar o histórico.');
      }
    } finally {
      if (currentRequest === requestId.current) {
        setLoading(false);
      }
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void loadHistory({
      productId: productId === '' ? undefined : Number(productId),
      supplierId: supplierId === '' ? undefined : Number(supplierId),
      importId: importId === '' ? undefined : importId,
    });
  }

  function clearFilters() {
    setProductId('');
    setSupplierId('');
    setImportId('');
    void loadHistory({});
  }

  return (
    <section>
      <h2>Histórico de preços</h2>

      <form className="filters" onSubmit={handleSubmit}>
        <label htmlFor="history-product">Produto</label>
        <select
          id="history-product"
          value={productId}
          onChange={(event) => setProductId(event.target.value)}
        >
          <option value="">Todos os produtos</option>
          {products.map((product) => (
            <option key={product.id} value={product.id}>
              {product.name}
            </option>
          ))}
        </select>

        <label htmlFor="history-supplier">Fornecedor</label>
        <select
          id="history-supplier"
          value={supplierId}
          onChange={(event) => setSupplierId(event.target.value)}
        >
          <option value="">Todos os fornecedores</option>
          {suppliers.map((supplier) => (
            <option key={supplier.id} value={supplier.id}>
              {supplier.name}
            </option>
          ))}
        </select>

        <label htmlFor="history-import">Importação</label>
        <select
          id="history-import"
          value={importId}
          onChange={(event) => setImportId(event.target.value)}
        >
          <option value="">Todas as importações</option>
          {imports.map((summary) => (
            <option key={summary.id} value={summary.id}>
              {summary.file_name} — {formatDate(summary.reference_date)}
            </option>
          ))}
        </select>

        <button type="submit">Filtrar</button>
        <button type="button" onClick={clearFilters}>
          Limpar
        </button>
      </form>

      {loading ? <p role="status">Carregando histórico…</p> : null}

      {loadError ? (
        <div className="alert alert-error" role="alert">
          <p>{loadError}</p>
          <button
            type="button"
            onClick={() =>
              void loadHistory({
                productId:
                  productId === '' ? undefined : Number(productId),
                supplierId:
                  supplierId === '' ? undefined : Number(supplierId),
                importId: importId === '' ? undefined : importId,
              })
            }
          >
            Tentar novamente
          </button>
        </div>
      ) : null}

      {!loading && !loadError && entries.length === 0 ? (
        <p>Nenhum preço no histórico para os filtros.</p>
      ) : null}

      {entries.length > 0 ? (
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th scope="col">Produto</th>
                <th scope="col">Fornecedor</th>
                <th scope="col">Apresentação</th>
                <th scope="col">Referência</th>
                <th scope="col">Preço</th>
                <th scope="col">Preço anterior</th>
                <th scope="col">Diferença</th>
                <th scope="col">Variação</th>
                <th scope="col">Classificação</th>
              </tr>
            </thead>
            <tbody>
              {entries.map((entry) => (
                <tr key={entry.id}>
                  <td>{entry.product_name}</td>
                  <td>{entry.supplier_name}</td>
                  <td>{entry.presentation}</td>
                  <td>{formatDate(entry.reference_date)}</td>
                  <td>{formatMoney(entry.price)}</td>
                  <td>{formatMoney(entry.previous_price)}</td>
                  <td>{formatMoney(entry.difference)}</td>
                  <td>{formatPercent(entry.variation_percent)}</td>
                  <td>
                    <ClassificationBadge
                      classification={entry.classification}
                      value={
                        entry.classification === 'NEW'
                          ? formatMoney(entry.price)
                          : formatPercent(entry.variation_percent)
                      }
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </section>
  );
}
