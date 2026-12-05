// Ed25519 key pair generation, RFC 8410 PEM, RFC 8037 JWK, and RFC 8709 OpenSSH formatting
// 100% browser-local using Web Crypto CSPRNG (crypto.getRandomValues) + @noble/curves/ed25519

import { ed25519 } from '@noble/curves/ed25519.js'

const ED25519_SPKI_PREFIX = new Uint8Array([
  0x30, 0x2a, 0x30, 0x05, 0x06, 0x03, 0x2b, 0x65, 0x70, 0x03, 0x21, 0x00,
])

const ED25519_PKCS8_PREFIX = new Uint8Array([
  0x30, 0x2e, 0x02, 0x01, 0x00, 0x30, 0x05, 0x06, 0x03, 0x2b, 0x65, 0x70, 0x04, 0x22, 0x04, 0x20,
])

function getRandomBytes(length: number): Uint8Array {
  const cryptoApi = globalThis.crypto
  if (!cryptoApi?.getRandomValues) {
    throw new Error('Secure random generation requires the Web Crypto API')
  }
  const arr = new Uint8Array(length)
  cryptoApi.getRandomValues(arr)
  return arr
}

function concatBytes(...arrays: Uint8Array[]): Uint8Array {
  const total = arrays.reduce((sum, a) => sum + a.length, 0)
  const out = new Uint8Array(total)
  let offset = 0
  for (const arr of arrays) {
    out.set(arr, offset)
    offset += arr.length
  }
  return out
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = ''
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i])
  return btoa(binary)
}

function bytesToBase64Url(bytes: Uint8Array): string {
  return bytesToBase64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '')
}

function formatPem(der: Uint8Array, label: 'PUBLIC KEY' | 'PRIVATE KEY'): string {
  const b64 = bytesToBase64(der)
  const lines = b64.match(/.{1,64}/g) ?? [b64]
  return `-----BEGIN ${label}-----\n${lines.join('\n')}\n-----END ${label}-----`
}

function encodeUint32(n: number): Uint8Array {
  return new Uint8Array([(n >>> 24) & 0xff, (n >>> 16) & 0xff, (n >>> 8) & 0xff, n & 0xff])
}

function encodeSshBytes(bytes: Uint8Array): Uint8Array {
  return concatBytes(encodeUint32(bytes.length), bytes)
}

async function sha256Base64NoPad(bytes: Uint8Array): Promise<string> {
  const copy = new Uint8Array(bytes.length)
  copy.set(bytes)
  const digest = await globalThis.crypto.subtle.digest('SHA-256', copy.buffer)
  return bytesToBase64(new Uint8Array(digest)).replace(/=+$/, '')
}

export interface GeneratedEd25519KeyPair {
  privateSeed: Uint8Array
  publicKey: Uint8Array
  publicKeyPem: string
  privateKeyPem: string
  publicJwk: string
  privateJwk: string
  openSshPublicKey: string
  publicKeyHex: string
  privateSeedHex: string
  publicKeyBase64: string
  privateSeedBase64: string
  sshFingerprint: string
}

export async function generateEd25519KeyPair(comment = 'ed25519@randomkeygen'): Promise<GeneratedEd25519KeyPair> {
  const privateSeed = getRandomBytes(32)
  const publicKey = ed25519.getPublicKey(privateSeed)

  const spkiDer = concatBytes(ED25519_SPKI_PREFIX, publicKey)
  const pkcs8Der = concatBytes(ED25519_PKCS8_PREFIX, privateSeed)

  const x = bytesToBase64Url(publicKey)
  const d = bytesToBase64Url(privateSeed)

  const sshType = new TextEncoder().encode('ssh-ed25519')
  const sshBlob = concatBytes(encodeSshBytes(sshType), encodeSshBytes(publicKey))
  const sshFingerprint = `SHA256:${await sha256Base64NoPad(sshBlob)}`
  const cleanComment = comment.replace(/[\r\n\t]+/g, ' ').trim()
  const openSshPublicKey = cleanComment
    ? `ssh-ed25519 ${bytesToBase64(sshBlob)} ${cleanComment}`
    : `ssh-ed25519 ${bytesToBase64(sshBlob)}`

  return {
    privateSeed,
    publicKey,
    publicKeyPem: formatPem(spkiDer, 'PUBLIC KEY'),
    privateKeyPem: formatPem(pkcs8Der, 'PRIVATE KEY'),
    publicJwk: JSON.stringify({ kty: 'OKP', crv: 'Ed25519', x }, null, 2),
    privateJwk: JSON.stringify({ kty: 'OKP', crv: 'Ed25519', x, d }, null, 2),
    openSshPublicKey,
    publicKeyHex: bytesToHex(publicKey),
    privateSeedHex: bytesToHex(privateSeed),
    publicKeyBase64: bytesToBase64(publicKey),
    privateSeedBase64: bytesToBase64(privateSeed),
    sshFingerprint,
  }
}

export function signEd25519Message(message: string, privateSeed: Uint8Array): {
  signature: Uint8Array
  signatureBase64: string
  signatureHex: string
} {
  const bytes = new TextEncoder().encode(message)
  const signature = ed25519.sign(bytes, privateSeed)
  return {
    signature,
    signatureBase64: bytesToBase64(signature),
    signatureHex: bytesToHex(signature),
  }
}

export function verifyEd25519Message(signature: Uint8Array, message: string, publicKey: Uint8Array): boolean {
  const bytes = new TextEncoder().encode(message)
  return ed25519.verify(signature, bytes, publicKey)
}
