import '../database/env';
export const ACCESS_TTL=15*60;
export const REFRESH_TTL=7*24*60*60;
export const JWT_ISSUER='lab9-store';
export const ACCESS_AUDIENCE='lab9-api';
export const REFRESH_AUDIENCE='lab9-refresh';
export function authSecrets() {
 const access=process.env.JWT_ACCESS_SECRET;const refresh=process.env.JWT_REFRESH_SECRET;
 if(!access || !refresh || Buffer.byteLength(access)<32 || Buffer.byteLength(refresh)<32 || access===refresh)
  throw new Error('JWT_ACCESS_SECRET і JWT_REFRESH_SECRET мають бути різними секретами від 32 байтів. Виконайте npm run setup.');
 return {access,refresh};
}
