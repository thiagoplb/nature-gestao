import { describe, expect, it } from 'vitest';
import { ApiError } from './client';
import { fieldErrorsFrom } from './errors';

describe('fieldErrorsFrom', () => {
  it('maps string and list messages to the first message', () => {
    const error = new ApiError(422, 'validation_error', 'Dados inválidos.', {
      fields: { code: 'Informe o código.', name: ['Informe o nome.'] },
    });

    expect(fieldErrorsFrom(error)).toEqual({
      code: 'Informe o código.',
      name: 'Informe o nome.',
    });
  });

  it('returns an empty object when details has no fields', () => {
    const error = new ApiError(422, 'validation_error', 'Dados inválidos.');

    expect(fieldErrorsFrom(error)).toEqual({});
  });
});
