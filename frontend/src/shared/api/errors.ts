import type { ApiError } from './client';

export function fieldErrorsFrom(error: ApiError): Record<string, string> {
  const fields = error.details.fields;
  if (!fields || typeof fields !== 'object') {
    return {};
  }

  const result: Record<string, string> = {};
  for (const [field, message] of Object.entries(fields)) {
    if (typeof message === 'string') {
      result[field] = message;
    } else if (Array.isArray(message) && typeof message[0] === 'string') {
      result[field] = message[0];
    }
  }
  return result;
}
