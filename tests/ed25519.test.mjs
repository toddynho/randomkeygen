import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { test } from 'node:test'

import {
  generateEd25519KeyPair,
  signEd25519Message,
  verifyEd25519Message,
} from '../src/lib/ed25519.ts'

test('Ed25519 generates 32-byte keys, PEM, JWK, OpenSSH, and signs/verifies messages', async () => {
  const kp = await generateEd25519KeyPair('test@example.com')

  assert.equal(kp.privateSeed.length, 32)
  assert.equal(kp.publicKey.length, 32)
  assert.match(kp.publicKeyPem, /^-----BEGIN PUBLIC KEY-----\n[\s\S]+\n-----END PUBLIC KEY-----$/)
  assert.match(kp.privateKeyPem, /^-----BEGIN PRIVATE KEY-----\n[\s\S]+\n-----END PRIVATE KEY-----$/)
  assert.match(kp.openSshPublicKey, /^ssh-ed25519 [A-Za-z0-9+/=]+ test@example\.com$/)
  assert.match(kp.sshFingerprint, /^SHA256:[A-Za-z0-9+/]+$/)

  const pubJwk = JSON.parse(kp.publicJwk)
  const privJwk = JSON.parse(kp.privateJwk)
  assert.equal(pubJwk.kty, 'OKP')
  assert.equal(pubJwk.crv, 'Ed25519')
  assert.equal(privJwk.x, pubJwk.x)
  assert.ok(privJwk.d)

  const msg = 'EdDSA JWT signing test'
  const { signature } = signEd25519Message(msg, kp.privateSeed)
  assert.equal(signature.length, 64)
  assert.equal(verifyEd25519Message(signature, msg, kp.publicKey), true)
  assert.equal(verifyEd25519Message(signature, `${msg}!`, kp.publicKey), false)
})

test('Generated Ed25519 PEMs interoperate byte-for-byte with OpenSSL', async () => {
  try {
    execFileSync('openssl', ['version'], { encoding: 'utf8' })
  } catch {
    return
  }
  const kp = await generateEd25519KeyPair()
  const derivedPubPem = execFileSync('openssl', ['pkey', '-pubout'], {
    input: `${kp.privateKeyPem}\n`,
    encoding: 'utf8',
  }).trim()
  assert.equal(derivedPubPem, kp.publicKeyPem)
})
