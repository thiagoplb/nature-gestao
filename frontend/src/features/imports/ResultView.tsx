import type {
  Classification,
  ImportDetail,
  ImportItem,
  Product,
} from '../../shared/api/types';
import {
  formatDate,
  formatMoney,
  formatPercent,
  formatQuantity,
} from '../../shared/format';
import ClassificationBadge from '../../shared/ui/ClassificationBadge';
import ItemEditor from './ItemEditor';

const classificationOrder: Classification[] = [
  'INCREASED',
  'DECREASED',
  'UNCHANGED',
  'NEW',
  'PENDING',
];

interface ResultViewProps {
  detail: ImportDetail;
  products: Product[];
  onItemUpdated: (item: ImportItem) => void;
  onResolved: (detail: ImportDetail) => void;
}

function badgeValue(item: ImportItem): string | null {
  const comparison = item.comparison;
  if (!comparison) {
    return null;
  }
  if (comparison.classification === 'NEW') {
    return formatMoney(comparison.current_price);
  }
  return comparison.variation_percent === null
    ? null
    : formatPercent(comparison.variation_percent);
}

function itemLabel(item: ImportItem): string {
  return item.supplier_reference === null
    ? item.description
    : `${item.supplier_reference} · ${item.description}`;
}

function classificationOf(item: ImportItem): Classification | null {
  if (item.comparison) {
    return item.comparison.classification;
  }
  return item.status === 'PENDING' ? 'PENDING' : null;
}

export default function ResultView({
  detail,
  products,
  onItemUpdated,
  onResolved,
}: ResultViewProps) {
  const comparedItems = detail.items.filter(
    (item) =>
      item.comparison !== null && item.comparison.classification !== 'PENDING',
  );
  const pendingItems = detail.items.filter(
    (item) => item.status === 'PENDING' && !item.recorded,
  );

  return (
    <section>
      <h3>Resumo por classificação</h3>
      <ul className="classification-summary" aria-label="Resumo por classificação">
        {classificationOrder.map((classification) => (
          <li key={classification}>
            <ClassificationBadge classification={classification} />
            <strong>
              {
                detail.items.filter(
                  (item) => classificationOf(item) === classification,
                ).length
              }
            </strong>
          </li>
        ))}
      </ul>

      <h3>Comparação de preços</h3>
      <div className="table-scroll">
        <table className="data-table">
          <thead>
            <tr>
              <th scope="col">Item</th>
              <th scope="col">Apresentação</th>
              <th scope="col">Preço anterior</th>
              <th scope="col">Preço atual</th>
              <th scope="col">Diferença</th>
              <th scope="col">Variação</th>
              <th scope="col">Classificação</th>
            </tr>
          </thead>
          <tbody>
            {comparedItems.map((item) => (
              <tr key={item.id}>
                <td>{itemLabel(item)}</td>
                <td>{item.presentation}</td>
                <td>{formatMoney(item.comparison?.previous_price)}</td>
                <td>{formatMoney(item.comparison?.current_price)}</td>
                <td>{formatMoney(item.comparison?.difference)}</td>
                <td>{formatPercent(item.comparison?.variation_percent)}</td>
                <td>
                  {item.comparison ? (
                    <ClassificationBadge
                      classification={item.comparison.classification}
                      value={badgeValue(item)}
                    />
                  ) : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {pendingItems.length > 0 ? (
        <>
          <h3>Pendências</h3>
          <ul className="item-list">
            {pendingItems.map((item) => (
              <li key={item.id} className="card">
                <ItemEditor
                  importId={detail.id}
                  item={item}
                  products={products}
                  mode="resolve"
                  onItemUpdated={onItemUpdated}
                  onResolved={onResolved}
                />
              </li>
            ))}
          </ul>
        </>
      ) : null}

      {detail.absent_items.length > 0 ? (
        <>
          <h3>Itens ausentes neste arquivo</h3>
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col">Item</th>
                  <th scope="col">Apresentação</th>
                  <th scope="col">Unidade</th>
                  <th scope="col">Produto</th>
                  <th scope="col">Último preço</th>
                  <th scope="col">Última referência</th>
                </tr>
              </thead>
              <tbody>
                {detail.absent_items.map((absent) => (
                  <tr key={absent.supplier_item_id}>
                    <td>
                      {absent.supplier_reference === null
                        ? absent.description
                        : `${absent.supplier_reference} · ${absent.description}`}
                    </td>
                    <td>{absent.presentation}</td>
                    <td>{formatQuantity(absent.unit)}</td>
                    <td>{absent.product_name ?? '—'}</td>
                    <td>{formatMoney(absent.last_price)}</td>
                    <td>{formatDate(absent.last_reference_date)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : null}
    </section>
  );
}
