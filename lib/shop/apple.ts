import { createHash, timingSafeEqual, verify, X509Certificate } from 'node:crypto';

// 只认 Apple 签过名的购买凭据（JWS）。证书链要一路通到 Apple Root CA - G3，它的指纹写死在这里，不信对方带来的根证书。
// 同一个根证书下面还有别的用途的证书，所以叶子和中间那两张还要带着 App Store 专用的标记。

const ROOT = process.env.NODE_ENV !== 'production' && process.env.UNRULED_TEST_ROOT || '63343abfb89a6a03ebb57e9b3f5fa7be7c4f5c756f3017b3a8c488c3653e9179';
const APP = 'ink.unruled.app';
/** 1.2.840.113635.100.6.11.1 和 1.2.840.113635.100.6.2.1，DER 编码 */
const LEAF = Buffer.from('060a2a864886f7636406 0b01'.replace(' ', ''), 'hex'), MIDDLE = Buffer.from('060a2a864886f7636406 0201'.replace(' ', ''), 'hex');

type Json = Record<string, unknown>;

/** 验过签名才拆开，验不过返回 null */
export function open(jws: unknown): Json | null {
  try {
    if (typeof jws !== 'string' || jws.length > 20_000) return null;
    const [head, body, sign, ...rest] = jws.split('.');
    const read = (s: string): Json => JSON.parse(Buffer.from(s, 'base64url').toString());
    const { alg, x5c } = read(head);
    if (rest.length || alg !== 'ES256' || !Array.isArray(x5c) || x5c.length !== 3) return null;
    const [leaf, middle, root] = x5c.map((c) => new X509Certificate(Buffer.from(c, 'base64')));
    if (createHash('sha256').update(root.raw).digest('hex') !== ROOT) return null;
    if (!middle.ca || !middle.checkIssued(root) || !middle.verify(root.publicKey) || !leaf.checkIssued(middle) || !leaf.verify(middle.publicKey)) return null;
    if (!leaf.raw.includes(LEAF) || !middle.raw.includes(MIDDLE)) return null;
    if (!verify('sha256', Buffer.from(`${head}.${body}`), { key: leaf.publicKey, dsaEncoding: 'ieee-p1363' }, Buffer.from(sign, 'base64url'))) return null;
    const payload = read(body), at = Number(payload.signedDate);
    // 旧的凭据签名时证书还没过期就算数
    if (!Number.isFinite(at) || at > Date.now() + 86_400_000 || [leaf, middle].some((c) => at < Date.parse(c.validFrom) || at > Date.parse(c.validTo))) return null;
    return payload;
  } catch {
    return null;
  }
}

/** 一笔购买。sub 是订阅最初那笔的编号，续多少次都不变 */
export type Purchase = { id: string; sub: string; product: string; at: Date; until: Date | null; refunded: Date | null; sandbox: boolean };

/** device 是这台设备的编号。给了就要对得上，别人的凭据抄过来没用 */
export function purchase(jws: unknown, device?: string): Purchase | null {
  const p = open(jws);
  if (!p || p.bundleId !== APP || (p.environment !== 'Production' && p.environment !== 'Sandbox')) return null;
  if (![p.transactionId, p.originalTransactionId, p.productId].every((v) => typeof v === 'string' && v) || !Number.isFinite(p.purchaseDate)) return null;
  if (device !== undefined && !isFrom(device, p)) return null;
  const day = (v: unknown) => (Number.isFinite(v) ? new Date(v as number) : null);
  return { id: p.transactionId as string, sub: p.originalTransactionId as string, product: p.productId as string, at: day(p.purchaseDate)!, until: day(p.expiresDate), refunded: day(p.revocationDate), sandbox: p.environment === 'Sandbox' };
}

function isFrom(device: string, p: Json) {
  if (typeof p.deviceVerification !== 'string' || typeof p.deviceVerificationNonce !== 'string') return false;
  const want = createHash('sha384').update(p.deviceVerificationNonce.toLowerCase() + device.toLowerCase()).digest(), got = Buffer.from(p.deviceVerification, 'base64');
  return got.length === want.length && timingSafeEqual(got, want);
}
