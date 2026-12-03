import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { test } from 'node:test'

import {
  HYBRID_KEM_SPECS,
  ML_DSA_SPECS,
  ML_KEM_SPECS,
  SLH_DSA_SPECS,
  generateHybridKemKeyPair,
  generateMlDsaKeyPair,
  generateMlKemKeyPair,
  generateSlhDsaKeyPair,
  runHybridKemRoundTrip,
  runMlKemRoundTrip,
  signMlDsaMessage,
  signSlhDsaMessage,
  verifyMlDsaMessage,
  verifySlhDsaMessage,
} from '../src/lib/pqc.ts'

test('ML-KEM-512, 768, and 1024 generate spec-compliant keys and round-trip shared secrets', async () => {
  for (const variant of ['ML-KEM-512', 'ML-KEM-768', 'ML-KEM-1024']) {
    const spec = ML_KEM_SPECS[variant]
    const kp = await generateMlKemKeyPair(variant)

    assert.equal(kp.seed.length, spec.seedBytes)
    assert.equal(kp.publicKey.length, spec.publicKeyBytes)
    assert.equal(kp.secretKey.length, spec.secretKeyBytes)
    assert.match(kp.publicKeyPem, /^-----BEGIN PUBLIC KEY-----\n[\s\S]+\n-----END PUBLIC KEY-----$/)
    assert.match(kp.privateKeySeedPem, /^-----BEGIN PRIVATE KEY-----\n[\s\S]+\n-----END PRIVATE KEY-----$/)
    assert.match(kp.fingerprint, /^SHA256:[A-Za-z0-9+/]+$/)

    const rt = runMlKemRoundTrip(variant, kp.publicKey, kp.secretKey)
    assert.equal(rt.cipherText.length, spec.ciphertextBytes)
    assert.equal(rt.senderSharedSecretHex.length, spec.sharedSecretBytes * 2)
    assert.equal(rt.matched, true)
  }
})

test('ML-DSA-44, 65, and 87 generate spec-compliant keys and verify valid/tampered messages', async () => {
  for (const variant of ['ML-DSA-44', 'ML-DSA-65', 'ML-DSA-87']) {
    const spec = ML_DSA_SPECS[variant]
    const kp = await generateMlDsaKeyPair(variant)

    assert.equal(kp.seed.length, spec.seedBytes)
    assert.equal(kp.publicKey.length, spec.publicKeyBytes)
    assert.equal(kp.secretKey.length, spec.secretKeyBytes)
    assert.match(kp.publicKeyPem, /^-----BEGIN PUBLIC KEY-----\n[\s\S]+\n-----END PUBLIC KEY-----$/)
    assert.match(kp.privateKeySeedPem, /^-----BEGIN PRIVATE KEY-----\n[\s\S]+\n-----END PRIVATE KEY-----$/)
    assert.match(kp.fingerprint, /^SHA256:[A-Za-z0-9+/]+$/)

    const msg = 'CNSA 2.0 post-quantum signature check'
    const { signature } = signMlDsaMessage(variant, msg, kp.secretKey)
    assert.equal(signature.length, spec.signatureBytes)
    assert.equal(verifyMlDsaMessage(variant, signature, msg, kp.publicKey), true)
    assert.equal(verifyMlDsaMessage(variant, signature, `${msg}!`, kp.publicKey), false)
  }
})

test('Generated ML-KEM and ML-DSA PEMs interoperate byte-for-byte with OpenSSL 3.5+ when available', async () => {
  let version = ''
  try {
    version = execFileSync('openssl', ['version'], { encoding: 'utf8' })
  } catch {
    return // OpenSSL not installed in environment
  }
  const match = version.match(/OpenSSL\s+(\d+)\.(\d+)/)
  if (!match || Number(match[1]) < 3 || (Number(match[1]) === 3 && Number(match[2]) < 5)) {
    return
  }

  for (const variant of ['ML-KEM-512', 'ML-KEM-768', 'ML-KEM-1024']) {
    const kp = await generateMlKemKeyPair(variant)
    const derivedPubPem = execFileSync('openssl', ['pkey', '-pubout'], {
      input: `${kp.privateKeySeedPem}\n`,
      encoding: 'utf8',
    }).trim()
    assert.equal(derivedPubPem, kp.publicKeyPem, `OpenSSL pubout mismatch for ${variant}`)
  }

  for (const variant of ['ML-DSA-44', 'ML-DSA-65', 'ML-DSA-87']) {
    const kp = await generateMlDsaKeyPair(variant)
    const derivedPubPem = execFileSync('openssl', ['pkey', '-pubout'], {
      input: `${kp.privateKeySeedPem}\n`,
      encoding: 'utf8',
    }).trim()
    assert.equal(derivedPubPem, kp.publicKeyPem, `OpenSSL pubout mismatch for ${variant}`)
  }

  for (const variant of Object.keys(SLH_DSA_SPECS)) {
    const kp = await generateSlhDsaKeyPair(variant)
    const derivedPubPem = execFileSync('openssl', ['pkey', '-pubout'], {
      input: `${kp.privateKeyPem}\n`,
      encoding: 'utf8',
    }).trim()
    assert.equal(derivedPubPem, kp.publicKeyPem, `OpenSSL pubout mismatch for ${variant}`)
  }
})

test('SLH-DSA (FIPS 205) generates spec-compliant hash-based keys and signs/verifies messages', async () => {
  for (const variant of ['SLH-DSA-SHA2-128f', 'SLH-DSA-SHA2-256f', 'SLH-DSA-SHAKE-256f']) {
    const spec = SLH_DSA_SPECS[variant]
    const kp = await generateSlhDsaKeyPair(variant)

    assert.equal(kp.publicKey.length, spec.publicKeyBytes)
    assert.equal(kp.secretKey.length, spec.secretKeyBytes)
    assert.match(kp.publicKeyPem, /^-----BEGIN PUBLIC KEY-----\n[\s\S]+\n-----END PUBLIC KEY-----$/)
    assert.match(kp.privateKeyPem, /^-----BEGIN PRIVATE KEY-----\n[\s\S]+\n-----END PRIVATE KEY-----$/)

    const msg = 'FIPS 205 stateless hash-based signature test'
    const { signature } = signSlhDsaMessage(variant, msg, kp.secretKey)
    assert.equal(signature.length, spec.signatureBytes)
    assert.equal(verifySlhDsaMessage(variant, signature, msg, kp.publicKey), true)
    assert.equal(verifySlhDsaMessage(variant, signature, `${msg}!`, kp.publicKey), false)
  }
})

test('Hybrid KEMs (X-Wing, ML-KEM-768+P-256, ML-KEM-1024+P-384) generate keys and round-trip shared secrets', async () => {
  for (const variant of Object.keys(HYBRID_KEM_SPECS)) {
    const spec = HYBRID_KEM_SPECS[variant]
    const kp = await generateHybridKemKeyPair(variant)

    assert.equal(kp.seed.length, spec.seedBytes)
    assert.equal(kp.publicKey.length, spec.publicKeyBytes)
    assert.match(kp.fingerprint, /^SHA256:[A-Za-z0-9+/]+$/)

    const rt = runHybridKemRoundTrip(variant, kp.publicKey, kp.secretKey)
    assert.equal(rt.cipherText.length, spec.ciphertextBytes)
    assert.equal(rt.senderSharedSecretHex.length, 64)
    assert.equal(rt.matched, true)
  }
})
