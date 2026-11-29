import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ApiError,
  createImport,
  listImports,
  listSuppliers,
} from '../../shared/api/client';
import type { ImportSummary, Supplier } from '../../shared/api/types';
import { formatDate } from '../../shared/format';
import Field from '../../shared/ui/Field';
import { importStatusLabels, uploadErrorInfo, type UploadErrorInfo } from './labels';

export default function ImportsPage() {
  const navigate = useNavigate();
  const [imports, setImports] = useState<ImportSummary[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [supplierId, setSupplierId] = useState('');
  const [referenceDate, setReferenceDate] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [uploadError, setUploadError] = useState<UploadErrorInfo | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    try {
      const [importList, supplierList] = await Promise.all([
        listImports(),
        listSuppliers(),
      ]);
      setImports(importList);
      setSuppliers(supplierList);
    } catch {
      setLoadError('Não foi possível carregar as importações.');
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

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) {
      return;
    }

    const errors: Record<string, string> = {};
    if (supplierId === '') {
      errors.supplier_id = 'Selecione o fornecedor.';
    }
    if (file === null) {
      errors.file = 'Selecione o arquivo PDF.';
    }
    setFieldErrors(errors);
    setUploadError(null);
    if (Object.keys(errors).length > 0 || file === null) {
      return;
    }

    setSubmitting(true);
    try {
      const detail = await createImport({
        supplierId: Number(supplierId),
        referenceDate: referenceDate === '' ? undefined : referenceDate,
        file,
      });
      navigate(`/importacoes/${detail.id}`);
    } catch (caught) {
      setUploadError(
        caught instanceof ApiError
          ? uploadErrorInfo(caught)
          : { message: 'Não foi possível enviar o arquivo.' },
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section>
      <h2>Importações</h2>

      <form className="card form" onSubmit={handleSubmit} noValidate>
        <h3>Nova importação</h3>

        {uploadError ? (
          <div className="alert alert-error" role="alert">
            <p>{uploadError.message}</p>
            {uploadError.importId && uploadError.linkLabel ? (
              <Link to={`/importacoes/${uploadError.importId}`}>
                {uploadError.linkLabel}
              </Link>
            ) : null}
          </div>
        ) : null}

        <div className="form-grid">
          <Field
            id="import-supplier"
            label="Fornecedor"
            error={fieldErrors.supplier_id}
          >
            <select
              id="import-supplier"
              value={supplierId}
              onChange={(event) => setSupplierId(event.target.value)}
              aria-invalid={Boolean(fieldErrors.supplier_id)}
              aria-describedby={
                fieldErrors.supplier_id ? 'import-supplier-error' : undefined
              }
            >
              <option value="">Selecione um fornecedor</option>
              {suppliers.map((supplier) => (
                <option key={supplier.id} value={supplier.id}>
                  {supplier.name}
                </option>
              ))}
            </select>
          </Field>

          <Field id="import-reference-date" label="Data de referência">
            <input
              id="import-reference-date"
              type="date"
              value={referenceDate}
              onChange={(event) => setReferenceDate(event.target.value)}
            />
          </Field>

          <Field id="import-file" label="Arquivo PDF" error={fieldErrors.file}>
            <input
              id="import-file"
              type="file"
              accept="application/pdf"
              onChange={(event) => setFile(event.target.files?.[0] ?? null)}
              aria-invalid={Boolean(fieldErrors.file)}
              aria-describedby={
                fieldErrors.file ? 'import-file-error' : undefined
              }
            />
          </Field>
        </div>

        <div className="form-actions">
          <button type="submit" disabled={submitting}>
            {submitting ? 'Importando…' : 'Importar'}
          </button>
        </div>
      </form>

      {loading ? <p role="status">Carregando importações…</p> : null}

      {loadError ? (
        <div className="alert alert-error" role="alert">
          <p>{loadError}</p>
          <button type="button" onClick={retry}>
            Tentar novamente
          </button>
        </div>
      ) : null}

      {!loading && !loadError && imports.length === 0 ? (
        <p>Nenhuma importação registrada.</p>
      ) : null}

      {imports.length > 0 ? (
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th scope="col">Arquivo</th>
                <th scope="col">Fornecedor</th>
                <th scope="col">Data de referência</th>
                <th scope="col">Status</th>
                <th scope="col">Itens</th>
                <th scope="col">Pendentes</th>
                <th scope="col">Criado em</th>
                <th scope="col">Ações</th>
              </tr>
            </thead>
            <tbody>
              {imports.map((summary) => (
                <tr key={summary.id}>
                  <td>{summary.file_name}</td>
                  <td>{summary.supplier_name}</td>
                  <td>{formatDate(summary.reference_date)}</td>
                  <td>
                    <span
                      className={`status status-${summary.status.toLowerCase()}`}
                    >
                      {importStatusLabels[summary.status]}
                    </span>
                  </td>
                  <td>{summary.item_count}</td>
                  <td>{summary.pending_count}</td>
                  <td>{formatDate(summary.created_at)}</td>
                  <td>
                    <Link
                      to={`/importacoes/${summary.id}`}
                      aria-label={`Abrir ${summary.file_name}`}
                    >
                      Abrir
                    </Link>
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
