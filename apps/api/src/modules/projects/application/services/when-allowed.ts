import { ProjectKeyMissingError } from '../../domain/errors/project.errors';

/** Runs a read that needs another page's key; a caller without it gets `fallback` (the card shows what it may, and says nothing about the rest). */
export async function whenAllowed<T, F>(read: () => Promise<T>, fallback: F): Promise<T | F> {
  try {
    return await read();
  } catch (error) {
    if (error instanceof ProjectKeyMissingError) return fallback;
    throw error;
  }
}
