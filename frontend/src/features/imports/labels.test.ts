import { describe, expect, it } from 'vitest';
import { ApiError } from '../../shared/api/client';
import { itemErrorMessage, uploadErrorInfo } from './labels';

function apiError(
  code: string,
  details: Record<string, unknown> = {},
  status = 422,
): ApiError {
  return new ApiError(status, code, 'Mensagem do servidor.', details);
}

describe('uploadErrorInfo', () => {
  it('maps the file size and type limits', () => {
    expect(uploadErrorInfo(apiError('unknown_error', {}, 413)).message).toBe(
      'O arquivo excede o limite de upload.',
    );
    expect(uploadErrorInfo(apiError('unknown_error', {}, 415)).message).toBe(
      'Tipo de arquivo não suportado. Envie um PDF.',
    );
  });

  it('maps duplicated files to the original import', () => {
    const info = uploadErrorInfo(
      apiError(
        'duplicate_file',
        { existing_import_id: 'imp-9' },
        409,
      ),
    );

    expect(info).toEqual({
      message: 'Este arquivo já foi importado.',
      importId: 'imp-9',
      linkLabel: 'Ver importação original',
    });
  });

  it('maps document and layout errors', () => {
    expect(uploadErrorInfo(apiError('layout_mismatch')).message).toBe(
      'O layout do arquivo não corresponde ao layout do fornecedor.',
    );
    expect(uploadErrorInfo(apiError('pdf_without_text')).message).toBe(
      'O PDF não possui texto selecionável.',
    );
    expect(uploadErrorInfo(apiError('pdf_unreadable')).message).toBe(
      'Não foi possível ler o PDF.',
    );
  });

  it('links the last import when the reference date is older', () => {
    const info = uploadErrorInfo(
      apiError('reference_date_before_last_import', { import_id: 'imp-2' }),
    );

    expect(info.importId).toBe('imp-2');
    expect(info.linkLabel).toBe('Ver última importação');
  });

  it('maps a missing supplier and falls back to the API message', () => {
    expect(uploadErrorInfo(apiError('not_found', {}, 404)).message).toBe(
      'Fornecedor não encontrado.',
    );
    expect(uploadErrorInfo(apiError('unknown_error')).message).toBe(
      'Mensagem do servidor.',
    );
  });

  it('ignores non string import identifiers', () => {
    const info = uploadErrorInfo(
      apiError('duplicate_file', { existing_import_id: 9 }, 409),
    );

    expect(info.importId).toBeUndefined();
  });
});

describe('itemErrorMessage', () => {
  it('maps item level conflicts', () => {
    expect(itemErrorMessage(apiError('superseded_by_later_import'))).toBe(
      'Este item foi substituído por uma importação posterior.',
    );
    expect(itemErrorMessage(apiError('item_not_valid'))).toBe(
      'O item ainda possui pendências.',
    );
    expect(itemErrorMessage(apiError('invalid_status'))).toBe(
      'A importação não permite esta ação no estado atual.',
    );
  });

  it('falls back to the API message', () => {
    expect(itemErrorMessage(apiError('unknown_error'))).toBe(
      'Mensagem do servidor.',
    );
  });

  it('handles non API errors', () => {
    expect(itemErrorMessage(new Error('boom'))).toBe(
      'Não foi possível atualizar o item.',
    );
  });
});
