import { createHash } from 'node:crypto';

export function computeChecksum(payload) {
  const serialized = typeof payload === 'string' ? payload : JSON.stringify(payload);
  return createHash('sha256').update(serialized).digest('hex');
}
