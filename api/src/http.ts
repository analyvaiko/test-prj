import { AppError } from './errors';

/** Reads the list version the client last saw from If-Match (contract: required on list changes). */
export function parseIfMatch(raw: string | undefined): number {
  if (raw === undefined) throw new AppError('INVALID_REQUEST', 'If-Match header is required');
  const version = Number(raw.replace(/"/g, ''));
  if (!Number.isInteger(version) || version < 0) {
    throw new AppError('INVALID_REQUEST', 'If-Match must be the list version');
  }
  return version;
}
