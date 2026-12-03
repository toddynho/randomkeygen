// Post-quantum cryptography utilities: FIPS 203 (ML-KEM) & FIPS 204 (ML-DSA)
// 100% client-side using Web Crypto CSPRNG (crypto.getRandomValues) + @noble/post-quantum
// Exports RFC 9935 / RFC 9881 SPKI & PKCS#8 Seed PEMs compatible with OpenSSL 3.5+ and Go 1.24+

import { ml_kem512, ml_kem768, ml_kem1024 } from '@noble/post-quantum/ml-kem.js'
import { ml_dsa44, ml_dsa65, ml_dsa87 } from '@noble/post-quantum/ml-dsa.js'
import {
  slh_dsa_sha2_128f,
  slh_dsa_sha2_128s,
  slh_dsa_sha2_192f,
  slh_dsa_sha2_256f,
  slh_dsa_sha2_256s,
  slh_dsa_shake_256f,
} from '@noble/post-quantum/slh-dsa.js'
import {
  ml_kem768_x25519,
  ml_kem768_p256,
  ml_kem1024_p384,
} from '@noble/post-quantum/hybrid.js'

function getRandomBytes(length: number): Uint8Array {
  const cryptoApi = globalThis.crypto
  if (!cryptoApi?.getRandomValues) {
    throw new Error('Secure random generation requires the Web Crypto API')
  }
  const array = new Uint8Array(length)
  cryptoApi.getRandomValues(array)
  return array
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = ''
  const chunkSize = 0x8000
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, Math.min(i + chunkSize, bytes.length))
    binary += String.fromCharCode(...chunk)
  }
  return btoa(binary)
}

export type MlKemVariant = 'ML-KEM-512' | 'ML-KEM-768' | 'ML-KEM-1024'
export type MlDsaVariant = 'ML-DSA-44' | 'ML-DSA-65' | 'ML-DSA-87'

export interface MlKemSpec {
  variant: MlKemVariant
  fips: 'FIPS 203'
  rfc: 'RFC 9935'
  oid: string
  oidBytes: Uint8Array
  nistCategory: 1 | 3 | 5
  cnsa2: boolean
  seedBytes: number
  publicKeyBytes: number
  secretKeyBytes: number
  ciphertextBytes: number
  sharedSecretBytes: number
  summary: string
}

export interface MlDsaSpec {
  variant: MlDsaVariant
  fips: 'FIPS 204'
  rfc: 'RFC 9881'
  oid: string
  oidBytes: Uint8Array
  nistCategory: 2 | 3 | 5
  cnsa2: boolean
  seedBytes: number
  publicKeyBytes: number
  secretKeyBytes: number
  signatureBytes: number
  summary: string
}

export const ML_KEM_SPECS: Record<MlKemVariant, MlKemSpec> = {
  'ML-KEM-512': {
    variant: 'ML-KEM-512',
    fips: 'FIPS 203',
    rfc: 'RFC 9935',
    oid: '2.16.840.1.101.3.4.4.1',
    oidBytes: new Uint8Array([0x60, 0x86, 0x48, 0x01, 0x65, 0x03, 0x04, 0x04, 0x01]),
    nistCategory: 1,
    cnsa2: false,
    seedBytes: 64,
    publicKeyBytes: 800,
    secretKeyBytes: 1632,
    ciphertextBytes: 768,
    sharedSecretBytes: 32,
    summary: 'NIST Category 1 (~AES-128 security) — compact, bandwidth-constrained environments',
  },
  'ML-KEM-768': {
    variant: 'ML-KEM-768',
    fips: 'FIPS 203',
    rfc: 'RFC 9935',
    oid: '2.16.840.1.101.3.4.4.2',
    oidBytes: new Uint8Array([0x60, 0x86, 0x48, 0x01, 0x65, 0x03, 0x04, 0x04, 0x02]),
    nistCategory: 3,
    cnsa2: false,
    seedBytes: 64,
    publicKeyBytes: 1184,
    secretKeyBytes: 2400,
    ciphertextBytes: 1088,
    sharedSecretBytes: 32,
    summary: 'NIST Category 3 (~AES-192 security) — default for TLS 1.3 (X25519MLKEM768) and general web apps',
  },
  'ML-KEM-1024': {
    variant: 'ML-KEM-1024',
    fips: 'FIPS 203',
    rfc: 'RFC 9935',
    oid: '2.16.840.1.101.3.4.4.3',
    oidBytes: new Uint8Array([0x60, 0x86, 0x48, 0x01, 0x65, 0x03, 0x04, 0x04, 0x03]),
    nistCategory: 5,
    cnsa2: true,
    seedBytes: 64,
    publicKeyBytes: 1568,
    secretKeyBytes: 3168,
    ciphertextBytes: 1568,
    sharedSecretBytes: 32,
    summary: 'NIST Category 5 (~AES-256 security) — required by NSA CNSA 2.0 for maximum quantum margin',
  },
}

export const ML_DSA_SPECS: Record<MlDsaVariant, MlDsaSpec> = {
  'ML-DSA-44': {
    variant: 'ML-DSA-44',
    fips: 'FIPS 204',
    rfc: 'RFC 9881',
    oid: '2.16.840.1.101.3.4.3.17',
    oidBytes: new Uint8Array([0x60, 0x86, 0x48, 0x01, 0x65, 0x03, 0x04, 0x03, 0x11]),
    nistCategory: 2,
    cnsa2: false,
    seedBytes: 32,
    publicKeyBytes: 1312,
    secretKeyBytes: 2560,
    signatureBytes: 2420,
    summary: 'NIST Category 2 (~SHA-256 collision security) — smallest ML-DSA signatures',
  },
  'ML-DSA-65': {
    variant: 'ML-DSA-65',
    fips: 'FIPS 204',
    rfc: 'RFC 9881',
    oid: '2.16.840.1.101.3.4.3.18',
    oidBytes: new Uint8Array([0x60, 0x86, 0x48, 0x01, 0x65, 0x03, 0x04, 0x03, 0x12]),
    nistCategory: 3,
    cnsa2: false,
    seedBytes: 32,
    publicKeyBytes: 1952,
    secretKeyBytes: 4032,
    signatureBytes: 3309,
    summary: 'NIST Category 3 (~AES-192 security) — balanced commercial signing default',
  },
  'ML-DSA-87': {
    variant: 'ML-DSA-87',
    fips: 'FIPS 204',
    rfc: 'RFC 9881',
    oid: '2.16.840.1.101.3.4.3.19',
    oidBytes: new Uint8Array([0x60, 0x86, 0x48, 0x01, 0x65, 0x03, 0x04, 0x03, 0x13]),
    nistCategory: 5,
    cnsa2: true,
    seedBytes: 32,
    publicKeyBytes: 2592,
    secretKeyBytes: 4896,
    signatureBytes: 4627,
    summary: 'NIST Category 5 (~AES-256 security) — required by NSA CNSA 2.0 for code, cert & document signing',
  },
}

const ML_KEM_IMPL = {
  'ML-KEM-512': ml_kem512,
  'ML-KEM-768': ml_kem768,
  'ML-KEM-1024': ml_kem1024,
} as const

const ML_DSA_IMPL = {
  'ML-DSA-44': ml_dsa44,
  'ML-DSA-65': ml_dsa65,
  'ML-DSA-87': ml_dsa87,
} as const

// --- Minimal DER / PEM encoders (RFC 9935 & RFC 9881) ---

function concatBytes(...chunks: Uint8Array[]): Uint8Array {
  const total = chunks.reduce((sum, c) => sum + c.length, 0)
  const out = new Uint8Array(total)
  let offset = 0
  for (const chunk of chunks) {
    out.set(chunk, offset)
    offset += chunk.length
  }
  return out
}

function encodeDerLength(len: number): Uint8Array {
  if (len < 0x80) return new Uint8Array([len])
  if (len < 0x100) return new Uint8Array([0x81, len])
  if (len < 0x10000) return new Uint8Array([0x82, (len >> 8) & 0xff, len & 0xff])
  return new Uint8Array([0x83, (len >> 16) & 0xff, (len >> 8) & 0xff, len & 0xff])
}

function encodeTlv(tag: number, content: Uint8Array): Uint8Array {
  return concatBytes(new Uint8Array([tag]), encodeDerLength(content.length), content)
}

function encodeAlgorithmIdentifier(oidBytes: Uint8Array): Uint8Array {
  // Per RFC 9935 and RFC 9881, AlgorithmIdentifier parameters MUST be absent.
  const oidTlv = encodeTlv(0x06, oidBytes)
  return encodeTlv(0x30, oidTlv)
}

export function encodeSpkiDer(oidBytes: Uint8Array, rawPublicKey: Uint8Array): Uint8Array {
  const algId = encodeAlgorithmIdentifier(oidBytes)
  const bitStringBody = concatBytes(new Uint8Array([0x00]), rawPublicKey)
  const bitString = encodeTlv(0x03, bitStringBody)
  return encodeTlv(0x30, concatBytes(algId, bitString))
}

export function encodePkcs8SeedDer(oidBytes: Uint8Array, seed: Uint8Array): Uint8Array {
  // PKCS#8 OneAsymmetricKey v1 with [0] IMPLICIT OCTET STRING seed encoding (RFC 9935 / RFC 9881)
  const version = new Uint8Array([0x02, 0x01, 0x00])
  const algId = encodeAlgorithmIdentifier(oidBytes)
  const seedImplicit = encodeTlv(0x80, seed)
  const privateKeyOctet = encodeTlv(0x04, seedImplicit)
  return encodeTlv(0x30, concatBytes(version, algId, privateKeyOctet))
}

export function formatPem(der: Uint8Array, label: 'PUBLIC KEY' | 'PRIVATE KEY'): string {
  const b64 = bytesToBase64(der)
  const lines = b64.match(/.{1,64}/g) ?? [b64]
  return `-----BEGIN ${label}-----\n${lines.join('\n')}\n-----END ${label}-----`
}

export async function sha256Fingerprint(bytes: Uint8Array): Promise<string> {
  const copy = new Uint8Array(bytes.length)
  copy.set(bytes)
  const digest = await globalThis.crypto.subtle.digest('SHA-256', copy.buffer)
  const b64 = bytesToBase64(new Uint8Array(digest)).replace(/=+$/, '')
  return `SHA256:${b64}`
}

// --- ML-KEM Key Generation & Encapsulation Playground ---

export interface GeneratedMlKemKeyPair {
  variant: MlKemVariant
  spec: MlKemSpec
  seed: Uint8Array
  publicKey: Uint8Array
  secretKey: Uint8Array
  publicKeyPem: string
  privateKeySeedPem: string
  publicKeyBase64: string
  seedBase64: string
  secretKeyBase64: string
  publicKeyHex: string
  seedHex: string
  secretKeyHex: string
  fingerprint: string
}

export async function generateMlKemKeyPair(variant: MlKemVariant): Promise<GeneratedMlKemKeyPair> {
  const spec = ML_KEM_SPECS[variant]
  const impl = ML_KEM_IMPL[variant]
  const seed = getRandomBytes(spec.seedBytes)
  const { publicKey, secretKey } = impl.keygen(seed)

  const spkiDer = encodeSpkiDer(spec.oidBytes, publicKey)
  const pkcs8SeedDer = encodePkcs8SeedDer(spec.oidBytes, seed)
  const fingerprint = await sha256Fingerprint(spkiDer)

  return {
    variant,
    spec,
    seed,
    publicKey,
    secretKey,
    publicKeyPem: formatPem(spkiDer, 'PUBLIC KEY'),
    privateKeySeedPem: formatPem(pkcs8SeedDer, 'PRIVATE KEY'),
    publicKeyBase64: bytesToBase64(publicKey),
    seedBase64: bytesToBase64(seed),
    secretKeyBase64: bytesToBase64(secretKey),
    publicKeyHex: bytesToHex(publicKey),
    seedHex: bytesToHex(seed),
    secretKeyHex: bytesToHex(secretKey),
    fingerprint,
  }
}

export interface MlKemRoundTripResult {
  cipherText: Uint8Array
  cipherTextBase64: string
  cipherTextHex: string
  senderSharedSecretHex: string
  recipientSharedSecretHex: string
  matched: boolean
}

export function runMlKemRoundTrip(
  variant: MlKemVariant,
  publicKey: Uint8Array,
  secretKey: Uint8Array
): MlKemRoundTripResult {
  const impl = ML_KEM_IMPL[variant]
  const { cipherText, sharedSecret } = impl.encapsulate(publicKey)
  const recovered = impl.decapsulate(cipherText, secretKey)
  const senderSharedSecretHex = bytesToHex(sharedSecret)
  const recipientSharedSecretHex = bytesToHex(recovered)

  return {
    cipherText,
    cipherTextBase64: bytesToBase64(cipherText),
    cipherTextHex: bytesToHex(cipherText),
    senderSharedSecretHex,
    recipientSharedSecretHex,
    matched: senderSharedSecretHex === recipientSharedSecretHex,
  }
}

// --- ML-DSA Key Generation & Sign/Verify Playground ---

export interface GeneratedMlDsaKeyPair {
  variant: MlDsaVariant
  spec: MlDsaSpec
  seed: Uint8Array
  publicKey: Uint8Array
  secretKey: Uint8Array
  publicKeyPem: string
  privateKeySeedPem: string
  publicKeyBase64: string
  seedBase64: string
  secretKeyBase64: string
  publicKeyHex: string
  seedHex: string
  secretKeyHex: string
  fingerprint: string
}

export async function generateMlDsaKeyPair(variant: MlDsaVariant): Promise<GeneratedMlDsaKeyPair> {
  const spec = ML_DSA_SPECS[variant]
  const impl = ML_DSA_IMPL[variant]
  const seed = getRandomBytes(spec.seedBytes)
  const { publicKey, secretKey } = impl.keygen(seed)

  const spkiDer = encodeSpkiDer(spec.oidBytes, publicKey)
  const pkcs8SeedDer = encodePkcs8SeedDer(spec.oidBytes, seed)
  const fingerprint = await sha256Fingerprint(spkiDer)

  return {
    variant,
    spec,
    seed,
    publicKey,
    secretKey,
    publicKeyPem: formatPem(spkiDer, 'PUBLIC KEY'),
    privateKeySeedPem: formatPem(pkcs8SeedDer, 'PRIVATE KEY'),
    publicKeyBase64: bytesToBase64(publicKey),
    seedBase64: bytesToBase64(seed),
    secretKeyBase64: bytesToBase64(secretKey),
    publicKeyHex: bytesToHex(publicKey),
    seedHex: bytesToHex(seed),
    secretKeyHex: bytesToHex(secretKey),
    fingerprint,
  }
}

export function signMlDsaMessage(variant: MlDsaVariant, message: string, secretKey: Uint8Array): {
  signature: Uint8Array
  signatureBase64: string
  signatureHex: string
} {
  const impl = ML_DSA_IMPL[variant]
  const bytes = new TextEncoder().encode(message)
  const signature = impl.sign(bytes, secretKey)
  return {
    signature,
    signatureBase64: bytesToBase64(signature),
    signatureHex: bytesToHex(signature),
  }
}

export function verifyMlDsaMessage(
  variant: MlDsaVariant,
  signature: Uint8Array,
  message: string,
  publicKey: Uint8Array
): boolean {
  const impl = ML_DSA_IMPL[variant]
  const bytes = new TextEncoder().encode(message)
  return impl.verify(signature, bytes, publicKey)
}

// --- FIPS 205 SLH-DSA (SPHINCS+) Stateless Hash-Based Signatures ---

export type SlhDsaVariant =
  | 'SLH-DSA-SHA2-128f'
  | 'SLH-DSA-SHA2-128s'
  | 'SLH-DSA-SHA2-192f'
  | 'SLH-DSA-SHA2-256f'
  | 'SLH-DSA-SHA2-256s'
  | 'SLH-DSA-SHAKE-256f'

export interface SlhDsaSpec {
  variant: SlhDsaVariant
  fips: 'FIPS 205'
  rfc: 'RFC 9909'
  oid: string
  oidBytes: Uint8Array
  nistCategory: 1 | 3 | 5
  hashFamily: 'SHA-2' | 'SHAKE256'
  profile: 'fast (-f)' | 'small (-s)'
  seedBytes: number
  publicKeyBytes: number
  secretKeyBytes: number
  signatureBytes: number
  summary: string
}

export const SLH_DSA_SPECS: Record<SlhDsaVariant, SlhDsaSpec> = {
  'SLH-DSA-SHA2-128f': {
    variant: 'SLH-DSA-SHA2-128f',
    fips: 'FIPS 205',
    rfc: 'RFC 9909',
    oid: '2.16.840.1.101.3.4.3.21',
    oidBytes: new Uint8Array([0x60, 0x86, 0x48, 0x01, 0x65, 0x03, 0x04, 0x03, 0x15]),
    nistCategory: 1,
    hashFamily: 'SHA-2',
    profile: 'fast (-f)',
    seedBytes: 48,
    publicKeyBytes: 32,
    secretKeyBytes: 64,
    signatureBytes: 17088,
    summary: 'NIST Category 1 · Fast signing with 32-byte public key and 17.1 KB hash-only signatures',
  },
  'SLH-DSA-SHA2-128s': {
    variant: 'SLH-DSA-SHA2-128s',
    fips: 'FIPS 205',
    rfc: 'RFC 9909',
    oid: '2.16.840.1.101.3.4.3.20',
    oidBytes: new Uint8Array([0x60, 0x86, 0x48, 0x01, 0x65, 0x03, 0x04, 0x03, 0x14]),
    nistCategory: 1,
    hashFamily: 'SHA-2',
    profile: 'small (-s)',
    seedBytes: 48,
    publicKeyBytes: 32,
    secretKeyBytes: 64,
    signatureBytes: 7856,
    summary: 'NIST Category 1 · Smallest SLH-DSA signature (7.9 KB) for root certs and offline signing',
  },
  'SLH-DSA-SHA2-192f': {
    variant: 'SLH-DSA-SHA2-192f',
    fips: 'FIPS 205',
    rfc: 'RFC 9909',
    oid: '2.16.840.1.101.3.4.3.23',
    oidBytes: new Uint8Array([0x60, 0x86, 0x48, 0x01, 0x65, 0x03, 0x04, 0x03, 0x17]),
    nistCategory: 3,
    hashFamily: 'SHA-2',
    profile: 'fast (-f)',
    seedBytes: 72,
    publicKeyBytes: 48,
    secretKeyBytes: 96,
    signatureBytes: 35664,
    summary: 'NIST Category 3 (~AES-192) · Fast stateless hash-based signing with 48-byte public keys',
  },
  'SLH-DSA-SHA2-256f': {
    variant: 'SLH-DSA-SHA2-256f',
    fips: 'FIPS 205',
    rfc: 'RFC 9909',
    oid: '2.16.840.1.101.3.4.3.25',
    oidBytes: new Uint8Array([0x60, 0x86, 0x48, 0x01, 0x65, 0x03, 0x04, 0x03, 0x19]),
    nistCategory: 5,
    hashFamily: 'SHA-2',
    profile: 'fast (-f)',
    seedBytes: 96,
    publicKeyBytes: 64,
    secretKeyBytes: 128,
    signatureBytes: 49856,
    summary: 'NIST Category 5 (~AES-256) · Maximum hash-only security with fast signing (64 B pubkey)',
  },
  'SLH-DSA-SHA2-256s': {
    variant: 'SLH-DSA-SHA2-256s',
    fips: 'FIPS 205',
    rfc: 'RFC 9909',
    oid: '2.16.840.1.101.3.4.3.24',
    oidBytes: new Uint8Array([0x60, 0x86, 0x48, 0x01, 0x65, 0x03, 0x04, 0x03, 0x18]),
    nistCategory: 5,
    hashFamily: 'SHA-2',
    profile: 'small (-s)',
    seedBytes: 96,
    publicKeyBytes: 64,
    secretKeyBytes: 128,
    signatureBytes: 29792,
    summary: 'NIST Category 5 (~AES-256) · Compact Category 5 hash-only signatures (29.8 KB) for archives & roots',
  },
  'SLH-DSA-SHAKE-256f': {
    variant: 'SLH-DSA-SHAKE-256f',
    fips: 'FIPS 205',
    rfc: 'RFC 9909',
    oid: '2.16.840.1.101.3.4.3.31',
    oidBytes: new Uint8Array([0x60, 0x86, 0x48, 0x01, 0x65, 0x03, 0x04, 0x03, 0x1f]),
    nistCategory: 5,
    hashFamily: 'SHAKE256',
    profile: 'fast (-f)',
    seedBytes: 96,
    publicKeyBytes: 64,
    secretKeyBytes: 128,
    signatureBytes: 49856,
    summary: 'NIST Category 5 (~AES-256) · Built on SHA-3 / SHAKE256 for complete hash-family diversity',
  },
}

const SLH_DSA_IMPL = {
  'SLH-DSA-SHA2-128f': slh_dsa_sha2_128f,
  'SLH-DSA-SHA2-128s': slh_dsa_sha2_128s,
  'SLH-DSA-SHA2-192f': slh_dsa_sha2_192f,
  'SLH-DSA-SHA2-256f': slh_dsa_sha2_256f,
  'SLH-DSA-SHA2-256s': slh_dsa_sha2_256s,
  'SLH-DSA-SHAKE-256f': slh_dsa_shake_256f,
} as const

export function encodePkcs8RawDer(oidBytes: Uint8Array, rawSecretKey: Uint8Array): Uint8Array {
  // RFC 9909 SLH-DSA PKCS#8 wraps the raw secretKey bytes directly inside the privateKey OCTET STRING
  const version = new Uint8Array([0x02, 0x01, 0x00])
  const algId = encodeAlgorithmIdentifier(oidBytes)
  const privateKeyOctet = encodeTlv(0x04, rawSecretKey)
  return encodeTlv(0x30, concatBytes(version, algId, privateKeyOctet))
}

export interface GeneratedSlhDsaKeyPair {
  variant: SlhDsaVariant
  spec: SlhDsaSpec
  publicKey: Uint8Array
  secretKey: Uint8Array
  publicKeyPem: string
  privateKeyPem: string
  publicKeyBase64: string
  secretKeyBase64: string
  publicKeyHex: string
  secretKeyHex: string
  fingerprint: string
}

export async function generateSlhDsaKeyPair(variant: SlhDsaVariant): Promise<GeneratedSlhDsaKeyPair> {
  const spec = SLH_DSA_SPECS[variant]
  const impl = SLH_DSA_IMPL[variant]
  const seed = getRandomBytes(spec.seedBytes)
  const { publicKey, secretKey } = impl.keygen(seed)

  const spkiDer = encodeSpkiDer(spec.oidBytes, publicKey)
  const pkcs8Der = encodePkcs8RawDer(spec.oidBytes, secretKey)
  const fingerprint = await sha256Fingerprint(spkiDer)

  return {
    variant,
    spec,
    publicKey,
    secretKey,
    publicKeyPem: formatPem(spkiDer, 'PUBLIC KEY'),
    privateKeyPem: formatPem(pkcs8Der, 'PRIVATE KEY'),
    publicKeyBase64: bytesToBase64(publicKey),
    secretKeyBase64: bytesToBase64(secretKey),
    publicKeyHex: bytesToHex(publicKey),
    secretKeyHex: bytesToHex(secretKey),
    fingerprint,
  }
}

export function signSlhDsaMessage(variant: SlhDsaVariant, message: string, secretKey: Uint8Array): {
  signature: Uint8Array
  signatureBase64: string
  elapsedMs: number
} {
  const impl = SLH_DSA_IMPL[variant]
  const bytes = new TextEncoder().encode(message)
  const start = performance.now()
  const signature = impl.sign(bytes, secretKey)
  const elapsedMs = Math.round(performance.now() - start)
  return {
    signature,
    signatureBase64: bytesToBase64(signature),
    elapsedMs,
  }
}

export function verifySlhDsaMessage(
  variant: SlhDsaVariant,
  signature: Uint8Array,
  message: string,
  publicKey: Uint8Array
): boolean {
  const impl = SLH_DSA_IMPL[variant]
  const bytes = new TextEncoder().encode(message)
  return impl.verify(signature, bytes, publicKey)
}

// --- Hybrid Post-Quantum KEMs (X-Wing, ML-KEM-768+P-256, ML-KEM-1024+P-384) ---

export type HybridKemVariant = 'X-Wing' | 'ML-KEM-768+P-256' | 'ML-KEM-1024+P-384'

export interface HybridKemSpec {
  variant: HybridKemVariant
  displayName: string
  components: string
  combiner: string
  standard: string
  seedBytes: number
  publicKeyBytes: number
  ciphertextBytes: number
  sharedSecretBytes: number
  summary: string
}

export const HYBRID_KEM_SPECS: Record<HybridKemVariant, HybridKemSpec> = {
  'X-Wing': {
    variant: 'X-Wing',
    displayName: 'X-Wing (ML-KEM-768 + X25519)',
    components: 'ML-KEM-768 + X25519',
    combiner: 'SHA3-256 with \\.//^\\ domain label',
    standard: 'draft-connolly-cfrg-xwing-kem',
    seedBytes: 32,
    publicKeyBytes: 1216,
    ciphertextBytes: 1120,
    sharedSecretBytes: 32,
    summary: 'IETF CFRG general-purpose hybrid KEM — compact 32-byte seed, used in HPKE, age, and modern WebCrypto trials',
  },
  'ML-KEM-768+P-256': {
    variant: 'ML-KEM-768+P-256',
    displayName: 'ML-KEM-768 + P-256 (QSF)',
    components: 'ML-KEM-768 + NIST P-256',
    combiner: 'SHA3-256 QSF combiner',
    standard: 'NIST P-256 + FIPS 203 Hybrid',
    seedBytes: 32,
    publicKeyBytes: 1249,
    ciphertextBytes: 1153,
    sharedSecretBytes: 32,
    summary: 'FIPS-curve hybrid combining ML-KEM-768 with NIST P-256 for enterprise & regulated environments',
  },
  'ML-KEM-1024+P-384': {
    variant: 'ML-KEM-1024+P-384',
    displayName: 'ML-KEM-1024 + P-384 (CNSA Bridge)',
    components: 'ML-KEM-1024 + NIST P-384',
    combiner: 'SHA3-256 QSF combiner',
    standard: 'CNSA 1.0 (P-384) + CNSA 2.0 (ML-KEM-1024)',
    seedBytes: 32,
    publicKeyBytes: 1665,
    ciphertextBytes: 1665,
    sharedSecretBytes: 32,
    summary: 'Maximum-margin hybrid bridging CNSA 1.0 (P-384) and CNSA 2.0 (ML-KEM-1024) in a single key exchange',
  },
}

const HYBRID_KEM_IMPL = {
  'X-Wing': ml_kem768_x25519,
  'ML-KEM-768+P-256': ml_kem768_p256,
  'ML-KEM-1024+P-384': ml_kem1024_p384,
} as const

export interface GeneratedHybridKemKeyPair {
  variant: HybridKemVariant
  spec: HybridKemSpec
  seed: Uint8Array
  publicKey: Uint8Array
  secretKey: Uint8Array
  publicKeyBase64: string
  seedBase64: string
  publicKeyHex: string
  seedHex: string
  fingerprint: string
}

export async function generateHybridKemKeyPair(variant: HybridKemVariant): Promise<GeneratedHybridKemKeyPair> {
  const spec = HYBRID_KEM_SPECS[variant]
  const impl = HYBRID_KEM_IMPL[variant]
  const seed = getRandomBytes(spec.seedBytes)
  const { publicKey, secretKey } = impl.keygen(seed)
  const fingerprint = await sha256Fingerprint(publicKey)

  return {
    variant,
    spec,
    seed,
    publicKey,
    secretKey,
    publicKeyBase64: bytesToBase64(publicKey),
    seedBase64: bytesToBase64(seed),
    publicKeyHex: bytesToHex(publicKey),
    seedHex: bytesToHex(seed),
    fingerprint,
  }
}

export function runHybridKemRoundTrip(
  variant: HybridKemVariant,
  publicKey: Uint8Array,
  secretKey: Uint8Array
): MlKemRoundTripResult {
  const impl = HYBRID_KEM_IMPL[variant]
  const { cipherText, sharedSecret } = impl.encapsulate(publicKey)
  const recovered = impl.decapsulate(cipherText, secretKey)
  const senderSharedSecretHex = bytesToHex(sharedSecret)
  const recipientSharedSecretHex = bytesToHex(recovered)

  return {
    cipherText,
    cipherTextBase64: bytesToBase64(cipherText),
    cipherTextHex: bytesToHex(cipherText),
    senderSharedSecretHex,
    recipientSharedSecretHex,
    matched: senderSharedSecretHex === recipientSharedSecretHex,
  }
}
