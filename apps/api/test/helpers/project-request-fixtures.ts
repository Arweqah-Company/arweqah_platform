/** A 1×1 PNG, a project id that does not exist and a due moment three days ahead: what the project request suites share. */
export const PNG = Buffer.from('89504e470d0a1a0a0000000d4948445200000001000000010806000000', 'hex');
export const UNKNOWN = '00000000-0000-4000-8000-000000000999';
export const due = (): string => new Date(Date.now() + 3 * 86_400_000).toISOString();
