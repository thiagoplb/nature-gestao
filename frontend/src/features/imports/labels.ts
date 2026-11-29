import { ApiError } from '../../shared/api/client';
import type { ImportStatus, IssueCode } from '../../shared/api/types';

export const importStatusLabels: Record<ImportStatus, string> = {
  AWAITING_REVIEW: 'Aguardando revisão',
  COMPLETED: 'Concluída',
  PARTIAL: 'Concluída com pendências',
  FAILED: 'Falhou',
};

export const issueLabels: Record<IssueCode, string> = {
  missing_price: 'Preço ausente',
  zero_price: 'Preço zero',
  invalid_price: 'Preço inválido',
  unlinked: 'Sem produto associado',
  duplicated_in_file: 'Duplicado no arquivo',
};

export interface UploadErrorInfo {
  message: string;
  importId?: string;
  linkLabel?: string;
}

function detailImportId(error: ApiError, key: string): string | undefined {
  const value = error.details[key];
  return typeof value === 'string' ? value : undefined;
}

export function uploadErrorInfo(error: ApiError): UploadErrorInfo {
  if (error.status === 413) {
    return { message: 'O arquivo excede o limite de upload.' };
  }
  if (error.status === 415) {
    return { message: 'Tipo de arquivo não suportado. Envie um PDF.' };
  }
  switch (error.code) {
    case 'duplicate_file':
      return {
        message: 'Este arquivo já foi importado.',
        importId: detailImportId(error, 'existing_import_id'),
        linkLabel: 'Ver importação original',
      };
    case 'layout_mismatch':
      return {
        message: 'O layout do arquivo não corresponde ao layout do fornecedor.',
      };
    case 'pdf_without_text':
      return { message: 'O PDF não possui texto selecionável.' };
    case 'pdf_unreadable':
      return { message: 'Não foi possível ler o PDF.' };
    case 'reference_date_before_last_import':
      return {
        message:
          'A data de referência é anterior à última importação do fornecedor.',
        importId: detailImportId(error, 'import_id'),
        linkLabel: 'Ver última importação',
      };
    case 'not_found':
      return { message: 'Fornecedor não encontrado.' };
    default:
      return { message: error.message };
  }
}

export function itemErrorMessage(error: unknown): string {
  if (!(error instanceof ApiError)) {
    return 'Não foi possível atualizar o item.';
  }
  switch (error.code) {
    case 'superseded_by_later_import':
      return 'Este item foi substituído por uma importação posterior.';
    case 'item_not_valid':
      return 'O item ainda possui pendências.';
    case 'invalid_status':
      return 'A importação não permite esta ação no estado atual.';
    default:
      return error.message;
  }
}
