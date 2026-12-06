import assert from 'node:assert/strict'
import { test } from 'node:test'

import { analyzePasswordStrength } from '../src/lib/password-analyzer.ts'

test('catches common l33tspeak + year passwords that naive calculators overrate', () => {
  const report = analyzePasswordStrength('P@ssw0rd2024!')
  assert.ok(report.rawBits > 75, `Raw bits should look high (${report.rawBits})`)
  assert.ok(
    report.effectiveBits < 35,
    `Effective bits should heavily penalize l33tspeak + year, got ${report.effectiveBits}`,
  )
  assert.ok(['Very Weak', 'Weak'].includes(report.tier))
  assert.ok(report.patterns.some((p) => p.kind === 'l33t'))
  assert.ok(report.patterns.some((p) => p.kind === 'year'))
})

test('detects keyboard walks and sequential runs', () => {
  const report = analyzePasswordStrength('qwerty123456!')
  assert.ok(report.patterns.some((p) => p.kind === 'keyboard'))
  assert.ok(report.patterns.some((p) => p.kind === 'sequence'))
  assert.ok(report.effectiveBits < 35)
})

test('rates truly random 16-char passwords as Strong with 4 KDF crack estimates', () => {
  const report = analyzePasswordStrength('k9#Vm2!qPx7@Lr4$')
  assert.equal(report.length, 16)
  assert.ok(report.effectiveBits >= 90, `Expected >=90 effective bits, got ${report.effectiveBits}`)
  assert.ok(['Strong', 'Overkill'].includes(report.tier))
  assert.equal(report.crackEstimates.length, 4)
  assert.ok(report.checks.every((c) => c.passed))
})

test('recognizes multi-word passphrases cleanly', () => {
  const report = analyzePasswordStrength('correct-horse-battery-staple-glacier')
  assert.ok(report.patterns.some((p) => p.kind === 'passphrase'))
  assert.ok(report.effectiveBits >= 50)
})

test('handles empty input safely', () => {
  const report = analyzePasswordStrength('')
  assert.equal(report.effectiveBits, 0)
  assert.equal(report.tier, 'Very Weak')
  assert.equal(report.crackEstimates.length, 0)
})
