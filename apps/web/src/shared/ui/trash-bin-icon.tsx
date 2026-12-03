import { createLucideIcon } from 'lucide-react';

/** The platform's delete icon: a tapered bin with a wide lid and handle, no inner lines (red where it is used with `danger`). */
export const TrashBin = createLucideIcon('TrashBin', [
  ['path', { d: 'M3.5 6h17', key: 'lid' }],
  ['path', { d: 'M9 6V3.5h6V6', key: 'handle' }],
  ['path', { d: 'M6 6l1.3 14.5h9.4L18 6', key: 'body' }],
]);
