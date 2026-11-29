import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import {
  buildImportDetail,
  buildImportSummary,
  supplier,
} from '../../test/support/fixtures';
import { jsonResponse, stubFetch } from '../../test/support/http';
import ImportsPage from './ImportsPage';

const pdf = new File(['pdf'], 'Fornecedor_1.pdf', {
  type: 'application/pdf',
});

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/importacoes']}>
      <Routes>
        <Route path="/importacoes" element={<ImportsPage />} />
        <Route
          path="/importacoes/:id"
          element={<p>Detalhe da importação</p>}
        />
      </Routes>
    </MemoryRouter>,
  );
}

function listHandler(
  imports: ReturnType<typeof buildImportSummary>[] = [],
) {
  return (url: string) => {
    if (url === '/api/imports') {
      return jsonResponse(imports);
    }
    if (url === '/api/suppliers') {
      return jsonResponse([supplier]);
    }
    return undefined;
  };
}

async function fillUpload(
  user: ReturnType<typeof userEvent.setup>,
  options: { date?: string } = {},
) {
  await user.selectOptions(screen.getByLabelText('Fornecedor'), '1');
  if (options.date) {
    fireEvent.change(screen.getByLabelText('Data de referência'), {
      target: { value: options.date },
    });
  }
  await user.upload(screen.getByLabelText('Arquivo PDF'), pdf);
}

describe('ImportsPage', () => {
  it('shows loading and then the import list', async () => {
    const summary = buildImportSummary({
      status: 'COMPLETED',
      valid_count: 1,
      pending_count: 0,
    });
    stubFetch(listHandler([summary]));

    renderPage();

    expect(screen.getByRole('status')).toHaveTextContent(
      'Carregando importações…',
    );

    expect(await screen.findByText('Fornecedor_1.pdf')).toBeInTheDocument();
    expect(screen.getByText('Concluída')).toBeInTheDocument();
    expect(screen.getAllByText('01/11/2026').length).toBeGreaterThan(0);
    expect(
      screen.getByRole('link', { name: 'Abrir Fornecedor_1.pdf' }),
    ).toHaveAttribute('href', '/importacoes/imp-1');
  });

  it('shows the empty state', async () => {
    stubFetch(listHandler());

    renderPage();

    expect(
      await screen.findByText('Nenhuma importação registrada.'),
    ).toBeInTheDocument();
  });

  it('shows a load error and retries', async () => {
    let calls = 0;
    stubFetch((url) => {
      if (url === '/api/imports') {
        calls += 1;
        return calls === 1
          ? jsonResponse({ error: { code: 'unknown_error', message: 'x' } }, 500)
          : jsonResponse([buildImportSummary()]);
      }
      return jsonResponse([supplier]);
    });
    const user = userEvent.setup();

    renderPage();

    expect(
      await screen.findByText('Não foi possível carregar as importações.'),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Tentar novamente' }));

    expect(await screen.findByText('Fornecedor_1.pdf')).toBeInTheDocument();
  });

  it('uploads a PDF and opens the review page', async () => {
    const fetchMock = stubFetch((url, init) => {
      if (url === '/api/imports' && init?.method === 'POST') {
        return jsonResponse(buildImportDetail(), 201);
      }
      return listHandler()(url);
    });
    const user = userEvent.setup();

    renderPage();
    await screen.findByText('Nenhuma importação registrada.');

    await fillUpload(user, { date: '2026-11-01' });
    await user.click(screen.getByRole('button', { name: 'Importar' }));

    expect(
      await screen.findByText('Detalhe da importação'),
    ).toBeInTheDocument();

    const postCall = fetchMock.mock.calls.find(
      ([, init]) => init?.method === 'POST',
    );
    const form = postCall?.[1]?.body as FormData;
    expect(form.get('supplier_id')).toBe('1');
    expect(form.get('reference_date')).toBe('2026-11-01');
    expect(form.get('file')).toBe(pdf);
  });

  it('validates supplier and file before uploading', async () => {
    const fetchMock = stubFetch(listHandler());
    const user = userEvent.setup();

    renderPage();
    await screen.findByText('Nenhuma importação registrada.');

    await user.click(screen.getByRole('button', { name: 'Importar' }));

    expect(
      await screen.findByText('Selecione o fornecedor.'),
    ).toBeInTheDocument();
    expect(screen.getByText('Selecione o arquivo PDF.')).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('links the original import when the file is duplicated', async () => {
    stubFetch((url, init) => {
      if (init?.method === 'POST') {
        return jsonResponse(
          {
            error: {
              code: 'duplicate_file',
              message: 'Arquivo já importado.',
              details: { existing_import_id: 'imp-9' },
            },
          },
          409,
        );
      }
      return listHandler()(url);
    });
    const user = userEvent.setup();

    renderPage();
    await screen.findByText('Nenhuma importação registrada.');

    await fillUpload(user);
    await user.click(screen.getByRole('button', { name: 'Importar' }));

    expect(
      await screen.findByText('Este arquivo já foi importado.'),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Ver importação original' }),
    ).toHaveAttribute('href', '/importacoes/imp-9');
  });

  it.each([
    [413, 'O arquivo excede o limite de upload.'],
    [415, 'Tipo de arquivo não suportado. Envie um PDF.'],
  ])('maps status %s to a brazilian message', async (status, message) => {
    stubFetch((url, init) => {
      if (init?.method === 'POST') {
        return jsonResponse(
          { error: { code: 'unknown_error', message: 'x' } },
          status,
        );
      }
      return listHandler()(url);
    });
    const user = userEvent.setup();

    renderPage();
    await screen.findByText('Nenhuma importação registrada.');

    await fillUpload(user);
    await user.click(screen.getByRole('button', { name: 'Importar' }));

    expect(await screen.findByText(message)).toBeInTheDocument();
  });

  it('maps a layout mismatch to a brazilian message', async () => {
    stubFetch((url, init) => {
      if (init?.method === 'POST') {
        return jsonResponse(
          {
            error: {
              code: 'layout_mismatch',
              message: 'Layout mismatch.',
              details: {},
            },
          },
          422,
        );
      }
      return listHandler()(url);
    });
    const user = userEvent.setup();

    renderPage();
    await screen.findByText('Nenhuma importação registrada.');

    await fillUpload(user);
    await user.click(screen.getByRole('button', { name: 'Importar' }));

    expect(
      await screen.findByText(
        'O layout do arquivo não corresponde ao layout do fornecedor.',
      ),
    ).toBeInTheDocument();
  });

  it('links the last import when the reference date is older', async () => {
    stubFetch((url, init) => {
      if (init?.method === 'POST') {
        return jsonResponse(
          {
            error: {
              code: 'reference_date_before_last_import',
              message: 'Data anterior.',
              details: { import_id: 'imp-2' },
            },
          },
          422,
        );
      }
      return listHandler()(url);
    });
    const user = userEvent.setup();

    renderPage();
    await screen.findByText('Nenhuma importação registrada.');

    await fillUpload(user);
    await user.click(screen.getByRole('button', { name: 'Importar' }));

    expect(
      await screen.findByText(
        'A data de referência é anterior à última importação do fornecedor.',
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Ver última importação' }),
    ).toHaveAttribute('href', '/importacoes/imp-2');
  });

  it('shows a generic message when the request fails', async () => {
    stubFetch((url, init) => {
      if (init?.method === 'POST') {
        return undefined;
      }
      return listHandler()(url);
    });
    const user = userEvent.setup();

    renderPage();
    await screen.findByText('Nenhuma importação registrada.');

    await fillUpload(user);
    await user.click(screen.getByRole('button', { name: 'Importar' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Não foi possível enviar o arquivo.',
    );
  });
});
