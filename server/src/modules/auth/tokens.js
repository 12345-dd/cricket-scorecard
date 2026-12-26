import { createHash, randomBytes } from 'node:crypto';
import { jwtVerify, SignJWT } from 'jose';

const ISSUER = 'cricket-scorecard';

export const createSessionToken = () => randomBytes(32).toString('base64url');
export const hashSessionToken = (token) => createHash('sha256').update(token).digest('hex');

export function createTokens(secret) {
  const key = new TextEncoder().encode(secret);

  return {
    signAccessToken: (userId) =>
      new SignJWT()
        .setProtectedHeader({ alg: 'HS256' })
        .setIssuer(ISSUER)
        .setSubject(String(userId))
        .setIssuedAt()
        .setExpirationTime('15m')
        .sign(key),

    async verifyAccessToken(token) {
      try {
        const { payload } = await jwtVerify(token, key, { issuer: ISSUER, algorithms: ['HS256'] });
        return payload.sub;
      } catch {
        return null;
      }
    },
  };
}
