import { type FormEvent, useState } from 'react';
import { ApiError, createProduct, updateProduct } from '../../shared/api/client';
import { fieldErrorsFrom } from '../../shared/api/errors';
import type {
  Product,
  ProductInput,
  ProductStatus,
} from '../../shared/api/types';
import { parseDecimalInput, toDecimalInput } from '../../shared/format';
import Field from '../../shared/ui/Field';

interface ProductFormValues {
  code: string;
  name: string;
  category: string;
  unit: string;
  purchase_price: string;
  sale_price: string;
  stock_current: string;
  stock_minimum: string;
  status: ProductStatus;
}

interface ProductFormProps {
  product: Product | null;
  onCancel: () => void;
  onSaved: (product: Product, created: boolean) => void;
}

function initialValues(product: Product | null): ProductFormValues {
  return {
    code: product?.code ?? '',
    name: product?.name ?? '',
    category: product?.category ?? '',
    unit: product?.unit ?? '',
    purchase_price: toDecimalInput(product?.purchase_price ?? null),
    sale_price: toDecimalInput(product?.sale_price ?? null),
    stock_current: toDecimalInput(product?.stock_current ?? '0'),
    stock_minimum: toDecimalInput(product?.stock_minimum ?? '0'),
    status: product?.status ?? 'ACTIVE',
  };
}

function buildInput(values: ProductFormValues): {
  input?: ProductInput;
  errors: Record<string, string>;
} {
  const errors: Record<string, string> = {};
  const code = values.code.trim();
  const name = values.name.trim();
  const unit = values.unit.trim();
  const purchasePrice = parseDecimalInput(values.purchase_price);
  const salePrice = parseDecimalInput(values.sale_price);
  const stockCurrent = parseDecimalInput(values.stock_current);
  const stockMinimum = parseDecimalInput(values.stock_minimum);

  if (code === '') errors.code = 'Informe o código.';
  if (name === '') errors.name = 'Informe o nome.';
  if (unit === '') errors.unit = 'Informe a unidade.';
  if (values.purchase_price.trim() !== '' && purchasePrice === null) {
    errors.purchase_price = 'Informe um valor válido (ex.: 32,00).';
  }
  if (values.sale_price.trim() !== '' && salePrice === null) {
    errors.sale_price = 'Informe um valor válido (ex.: 32,00).';
  }
  if (values.stock_current.trim() !== '' && stockCurrent === null) {
    errors.stock_current = 'Informe uma quantidade válida.';
  }
  if (values.stock_minimum.trim() !== '' && stockMinimum === null) {
    errors.stock_minimum = 'Informe uma quantidade válida.';
  }

  if (Object.keys(errors).length > 0) {
    return { errors };
  }

  return {
    errors,
    input: {
      code,
      name,
      category: values.category.trim() === '' ? null : values.category.trim(),
      unit,
      purchase_price: purchasePrice,
      sale_price: salePrice,
      stock_current: stockCurrent ?? '0',
      stock_minimum: stockMinimum ?? '0',
      status: values.status,
    },
  };
}

function resolveFieldErrors(error: ApiError): Record<string, string> {
  if (error.code === 'duplicate_code') {
    return { code: 'Já existe um produto com este código.' };
  }
  return fieldErrorsFrom(error);
}

export default function ProductForm({
  product,
  onCancel,
  onSaved,
}: ProductFormProps) {
  const [values, setValues] = useState<ProductFormValues>(() =>
    initialValues(product),
  );
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  function setValue<K extends keyof ProductFormValues>(
    key: K,
    value: ProductFormValues[K],
  ) {
    setValues((previous) => ({ ...previous, [key]: value }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) {
      return;
    }

    const { input, errors } = buildInput(values);
    setFieldErrors(errors);
    setSubmitError(null);
    if (!input) {
      return;
    }

    setSubmitting(true);
    try {
      const saved = product
        ? await updateProduct(product.id, input)
        : await createProduct(input);
      onSaved(saved, product === null);
    } catch (error) {
      if (error instanceof ApiError) {
        const fields = resolveFieldErrors(error);
        setFieldErrors(fields);
        if (Object.keys(fields).length === 0) {
          setSubmitError(error.message);
        }
      } else {
        setSubmitError('Não foi possível salvar o produto.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form className="card form" onSubmit={handleSubmit} noValidate>
      <h3>{product ? 'Editar produto' : 'Novo produto'}</h3>

      {submitError ? (
        <p className="alert alert-error" role="alert">
          {submitError}
        </p>
      ) : null}

      <div className="form-grid">
        <Field id="product-code" label="Código" error={fieldErrors.code}>
          <input
            id="product-code"
            value={values.code}
            onChange={(event) => setValue('code', event.target.value)}
            aria-invalid={Boolean(fieldErrors.code)}
            aria-describedby={
              fieldErrors.code ? 'product-code-error' : undefined
            }
            required
          />
        </Field>

        <Field id="product-name" label="Nome" error={fieldErrors.name}>
          <input
            id="product-name"
            value={values.name}
            onChange={(event) => setValue('name', event.target.value)}
            aria-invalid={Boolean(fieldErrors.name)}
            aria-describedby={
              fieldErrors.name ? 'product-name-error' : undefined
            }
            required
          />
        </Field>

        <Field id="product-category" label="Categoria">
          <input
            id="product-category"
            value={values.category}
            onChange={(event) => setValue('category', event.target.value)}
          />
        </Field>

        <Field id="product-unit" label="Unidade" error={fieldErrors.unit}>
          <input
            id="product-unit"
            value={values.unit}
            onChange={(event) => setValue('unit', event.target.value)}
            aria-invalid={Boolean(fieldErrors.unit)}
            aria-describedby={
              fieldErrors.unit ? 'product-unit-error' : undefined
            }
            required
          />
        </Field>

        <Field
          id="product-purchase-price"
          label="Preço de compra"
          hint="Use vírgula para centavos."
          error={fieldErrors.purchase_price}
        >
          <input
            id="product-purchase-price"
            inputMode="decimal"
            value={values.purchase_price}
            onChange={(event) => setValue('purchase_price', event.target.value)}
            aria-invalid={Boolean(fieldErrors.purchase_price)}
            aria-describedby={
              fieldErrors.purchase_price
                ? 'product-purchase-price-error'
                : undefined
            }
          />
        </Field>

        <Field
          id="product-sale-price"
          label="Preço de venda"
          error={fieldErrors.sale_price}
        >
          <input
            id="product-sale-price"
            inputMode="decimal"
            value={values.sale_price}
            onChange={(event) => setValue('sale_price', event.target.value)}
            aria-invalid={Boolean(fieldErrors.sale_price)}
            aria-describedby={
              fieldErrors.sale_price
                ? 'product-sale-price-error'
                : undefined
            }
          />
        </Field>

        <Field
          id="product-stock-current"
          label="Estoque atual"
          error={fieldErrors.stock_current}
        >
          <input
            id="product-stock-current"
            inputMode="decimal"
            value={values.stock_current}
            onChange={(event) => setValue('stock_current', event.target.value)}
            aria-invalid={Boolean(fieldErrors.stock_current)}
            aria-describedby={
              fieldErrors.stock_current
                ? 'product-stock-current-error'
                : undefined
            }
          />
        </Field>

        <Field
          id="product-stock-minimum"
          label="Estoque mínimo"
          error={fieldErrors.stock_minimum}
        >
          <input
            id="product-stock-minimum"
            inputMode="decimal"
            value={values.stock_minimum}
            onChange={(event) => setValue('stock_minimum', event.target.value)}
            aria-invalid={Boolean(fieldErrors.stock_minimum)}
            aria-describedby={
              fieldErrors.stock_minimum
                ? 'product-stock-minimum-error'
                : undefined
            }
          />
        </Field>

        <Field id="product-status" label="Status">
          <select
            id="product-status"
            value={values.status}
            onChange={(event) =>
              setValue('status', event.target.value as ProductStatus)
            }
          >
            <option value="ACTIVE">Ativo</option>
            <option value="INACTIVE">Inativo</option>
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
