import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { listProducts } from '../../shared/api/client';
import type { Product, ProductStatus } from '../../shared/api/types';
import { formatMoney } from '../../shared/format';
import ProductForm from './ProductForm';

const statusLabels: Record<ProductStatus, string> = {
  ACTIVE: 'Ativo',
  INACTIVE: 'Inativo',
};

export default function ProductsPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [query, setQuery] = useState('');
  const [appliedQuery, setAppliedQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async (search: string) => {
    try {
      setProducts(await listProducts(search === '' ? undefined : search));
    } catch {
      setLoadError('Não foi possível carregar os produtos.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load(appliedQuery);
  }, [appliedQuery, load]);

  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setLoadError(null);
    setAppliedQuery(query.trim());
  }

  function retry() {
    setLoading(true);
    setLoadError(null);
    void load(appliedQuery);
  }

  function openCreate() {
    setEditing(null);
    setFormOpen(true);
    setNotice(null);
  }

  function openEdit(product: Product) {
    setEditing(product);
    setFormOpen(true);
    setNotice(null);
  }

  function closeForm() {
    setFormOpen(false);
    setEditing(null);
  }

  function handleSaved(saved: Product, created: boolean) {
    setProducts((previous) =>
      created
        ? [saved, ...previous]
        : previous.map((product) =>
            product.id === saved.id ? saved : product,
          ),
    );
    setFormOpen(false);
    setEditing(null);
    setNotice(
      created
        ? 'Produto criado com sucesso.'
        : 'Produto atualizado com sucesso.',
    );
  }

  return (
    <section>
      <div className="page-header">
        <h2>Produtos</h2>
        <button type="button" onClick={openCreate}>
          Novo produto
        </button>
      </div>

      <form className="toolbar" role="search" onSubmit={handleSearch}>
        <label htmlFor="product-search">Buscar</label>
        <input
          id="product-search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Código ou nome"
        />
        <button type="submit">Buscar</button>
      </form>

      {notice ? (
        <p className="alert alert-success" role="status">
          {notice}
        </p>
      ) : null}

      {formOpen ? (
        <ProductForm
          product={editing}
          onCancel={closeForm}
          onSaved={handleSaved}
        />
      ) : null}

      {loading ? <p role="status">Carregando produtos…</p> : null}

      {loadError ? (
        <div className="alert alert-error" role="alert">
          <p>{loadError}</p>
          <button type="button" onClick={retry}>
            Tentar novamente
          </button>
        </div>
      ) : null}

      {!loading && !loadError && products.length === 0 ? (
        <p>
          {appliedQuery === ''
            ? 'Nenhum produto cadastrado.'
            : 'Nenhum produto encontrado para a busca.'}
        </p>
      ) : null}

      {products.length > 0 ? (
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th scope="col">Código</th>
                <th scope="col">Nome</th>
                <th scope="col">Categoria</th>
                <th scope="col">Unidade</th>
                <th scope="col">Preço de compra</th>
                <th scope="col">Preço de venda</th>
                <th scope="col">Estoque atual</th>
                <th scope="col">Estoque mínimo</th>
                <th scope="col">Status</th>
                <th scope="col">Ações</th>
              </tr>
            </thead>
            <tbody>
              {products.map((product) => (
                <tr key={product.id}>
                  <td>{product.code}</td>
                  <td>{product.name}</td>
                  <td>{product.category ?? '—'}</td>
                  <td>{product.unit}</td>
                  <td>{formatMoney(product.purchase_price)}</td>
                  <td>{formatMoney(product.sale_price)}</td>
                  <td>{product.stock_current}</td>
                  <td>{product.stock_minimum}</td>
                  <td>{statusLabels[product.status]}</td>
                  <td>
                    <button
                      type="button"
                      onClick={() => openEdit(product)}
                      aria-label={`Editar ${product.name}`}
                    >
                      Editar
                    </button>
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
