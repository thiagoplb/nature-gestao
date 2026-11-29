import { useCallback, useEffect, useState } from 'react';
import { listLayouts, listSuppliers } from '../../shared/api/client';
import type { Layout, Supplier } from '../../shared/api/types';
import SupplierForm from './SupplierForm';

export default function SuppliersPage() {
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [layouts, setLayouts] = useState<Layout[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [supplierList, layoutList] = await Promise.all([
        listSuppliers(),
        listLayouts(),
      ]);
      setSuppliers(supplierList);
      setLayouts(layoutList);
    } catch {
      setLoadError('Não foi possível carregar os fornecedores.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  function retry() {
    setLoading(true);
    setLoadError(null);
    void load();
  }

  function openCreate() {
    setFormOpen(true);
    setNotice(null);
  }

  function closeForm() {
    setFormOpen(false);
  }

  function handleSaved(supplier: Supplier) {
    setSuppliers((previous) => [supplier, ...previous]);
    setFormOpen(false);
    setNotice('Fornecedor criado com sucesso.');
  }

  function layoutLabel(code: string): string {
    return layouts.find((layout) => layout.code === code)?.label ?? code;
  }

  return (
    <section>
      <div className="page-header">
        <h2>Fornecedores</h2>
        <button
          type="button"
          onClick={openCreate}
          disabled={loading || loadError !== null || layouts.length === 0}
        >
          Novo fornecedor
        </button>
      </div>

      {notice ? (
        <p className="alert alert-success" role="status">
          {notice}
        </p>
      ) : null}

      {formOpen ? (
        <SupplierForm
          layouts={layouts}
          onCancel={closeForm}
          onSaved={handleSaved}
        />
      ) : null}

      {loading ? <p role="status">Carregando fornecedores…</p> : null}

      {loadError ? (
        <div className="alert alert-error" role="alert">
          <p>{loadError}</p>
          <button type="button" onClick={retry}>
            Tentar novamente
          </button>
        </div>
      ) : null}

      {!loading && !loadError && suppliers.length === 0 ? (
        <p>Nenhum fornecedor cadastrado.</p>
      ) : null}

      {suppliers.length > 0 ? (
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th scope="col">Nome</th>
                <th scope="col">CNPJ</th>
                <th scope="col">Layout</th>
              </tr>
            </thead>
            <tbody>
              {suppliers.map((supplier) => (
                <tr key={supplier.id}>
                  <td>{supplier.name}</td>
                  <td>{supplier.tax_id ?? '—'}</td>
                  <td>{layoutLabel(supplier.layout_code)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </section>
  );
}
