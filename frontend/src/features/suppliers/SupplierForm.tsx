import { type FormEvent, useState } from 'react';
import { ApiError, createSupplier } from '../../shared/api/client';
import { fieldErrorsFrom } from '../../shared/api/errors';
import type {
  Layout,
  LayoutCode,
  Supplier,
  SupplierInput,
} from '../../shared/api/types';
import Field from '../../shared/ui/Field';

interface SupplierFormProps {
  layouts: Layout[];
  onCancel: () => void;
  onSaved: (supplier: Supplier) => void;
}

export default function SupplierForm({
  layouts,
  onCancel,
  onSaved,
}: SupplierFormProps) {
  const [name, setName] = useState('');
  const [taxId, setTaxId] = useState('');
  const [layoutCode, setLayoutCode] = useState<LayoutCode | ''>(
    layouts[0]?.code ?? '',
  );
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) {
      return;
    }

    const errors: Record<string, string> = {};
    const trimmedName = name.trim();
    if (trimmedName === '') errors.name = 'Informe o nome.';
    if (layoutCode === '') errors.layout_code = 'Selecione um layout.';

    setFieldErrors(errors);
    setSubmitError(null);
    if (Object.keys(errors).length > 0) {
      return;
    }

    const input: SupplierInput = {
      name: trimmedName,
      tax_id: taxId.trim() === '' ? null : taxId.trim(),
      layout_code: layoutCode as LayoutCode,
    };

    setSubmitting(true);
    try {
      onSaved(await createSupplier(input));
    } catch (error) {
      if (error instanceof ApiError) {
        const fields =
          error.code === 'duplicate_name'
            ? { name: 'Já existe um fornecedor com este nome.' }
            : fieldErrorsFrom(error);
        setFieldErrors(fields);
        if (Object.keys(fields).length === 0) {
          setSubmitError(error.message);
        }
      } else {
        setSubmitError('Não foi possível salvar o fornecedor.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form className="card form" onSubmit={handleSubmit} noValidate>
      <h3>Novo fornecedor</h3>

      {submitError ? (
        <p className="alert alert-error" role="alert">
          {submitError}
        </p>
      ) : null}

      <div className="form-grid">
        <Field id="supplier-name" label="Nome" error={fieldErrors.name}>
          <input
            id="supplier-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            aria-invalid={Boolean(fieldErrors.name)}
            aria-describedby={
              fieldErrors.name ? 'supplier-name-error' : undefined
            }
            required
          />
        </Field>

        <Field id="supplier-tax-id" label="CNPJ">
          <input
            id="supplier-tax-id"
            value={taxId}
            onChange={(event) => setTaxId(event.target.value)}
          />
        </Field>

        <Field id="supplier-layout" label="Layout" error={fieldErrors.layout_code}>
          <select
            id="supplier-layout"
            value={layoutCode}
            onChange={(event) =>
              setLayoutCode(event.target.value as LayoutCode)
            }
            aria-invalid={Boolean(fieldErrors.layout_code)}
            aria-describedby={
              fieldErrors.layout_code ? 'supplier-layout-error' : undefined
            }
            required
          >
            {layouts.map((layout) => (
              <option key={layout.code} value={layout.code}>
                {layout.label}
              </option>
            ))}
          </select>
        </Field>
      </div>

      <div className="form-actions">
        <button type="submit" disabled={submitting}>
          {submitting ? 'Salvando…' : 'Salvar'}
        </button>
        <button type="button" onClick={onCancel} disabled={submitting}>
          Cancelar
        </button>
      </div>
    </form>
  );
}
