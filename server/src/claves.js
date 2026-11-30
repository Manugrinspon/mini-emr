import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

export function hashear(clave) {
  const sal = randomBytes(16).toString('hex');
  return `${sal}:${scryptSync(clave, sal, 64).toString('hex')}`;
}

export function verificar(clave, guardado) {
  const [sal, hash] = guardado.split(':');
  return timingSafeEqual(scryptSync(clave, sal, 64), Buffer.from(hash, 'hex'));
}
