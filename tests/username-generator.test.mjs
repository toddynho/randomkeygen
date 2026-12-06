import assert from 'node:assert/strict'
import { test } from 'node:test'

import {
  DEFAULT_USERNAME_OPTIONS,
  PLATFORMS,
  PLATFORM_MAP,
  applyPlatformPreset,
  estimateCombinations,
  formatCombinations,
  generateNumberSuffix,
  generateUsername,
  generateUsernameBatch,
  getCompatiblePlatforms,
  sanitizeKeyword,
} from '../src/lib/username-generator.ts'

const STYLES = ['gaming', 'professional', 'memorable', 'brandable', 'burner']

test('every platform preset generates handles valid for that platform across all styles', () => {
  for (const platform of PLATFORMS) {
    for (const style of STYLES) {
      const preset = {
        ...applyPlatformPreset(DEFAULT_USERNAME_OPTIONS, platform.id),
        style,
      }
      for (let i = 0; i < 15; i++) {
        const handle = generateUsername(preset)
        assert.ok(
          platform.validate(handle),
          `Expected "${handle}" (${style}) to be valid for ${platform.id}`,
        )
        assert.ok(
          handle.length <= preset.maxLength,
          `Expected "${handle}" length (${handle.length}) <= ${preset.maxLength} for ${platform.id}`,
        )
        assert.ok(
          handle.length >= platform.minLength,
          `Expected "${handle}" length (${handle.length}) >= ${platform.minLength} for ${platform.id}`,
        )
      }
    }
  }
})

test('4-digit number suffix skips birth-year range 1940–2029', () => {
  for (let i = 0; i < 1000; i++) {
    const suffix = generateNumberSuffix('4')
    assert.match(suffix, /^\d{4}$/)
    const num = Number(suffix)
    assert.ok(num < 1940 || num > 2029, `Unexpected birth-year-like number: ${suffix}`)
  }
})

test('keyword sanitization and placement work cleanly within platform limits', () => {
  assert.equal(sanitizeKeyword('  Todd! @#$ 99  '), 'Todd99')

  const startOpts = {
    ...DEFAULT_USERNAME_OPTIONS,
    style: 'gaming',
    keyword: 'synth',
    keywordPosition: 'start',
    separator: '_',
    caseStyle: 'lower',
    numberMode: 'none',
    maxLength: 20,
  }
  for (let i = 0; i < 20; i++) {
    const handle = generateUsername(startOpts)
    assert.ok(handle.startsWith('synth_'), `Expected "${handle}" to start with synth_`)
    assert.ok(handle.length <= 20)
  }

  const endOpts = {
    ...startOpts,
    keywordPosition: 'end',
  }
  for (let i = 0; i < 20; i++) {
    const handle = generateUsername(endOpts)
    assert.ok(handle.endsWith('_synth'), `Expected "${handle}" to end with _synth`)
    assert.ok(handle.length <= 20)
  }

  // Even under strict Xbox 12-char limit with keyword, output must remain valid
  const xboxSeedOpts = {
    ...applyPlatformPreset(DEFAULT_USERNAME_OPTIONS, 'xbox'),
    keyword: 'coffee',
  }
  for (let i = 0; i < 20; i++) {
    const handle = generateUsername(xboxSeedOpts)
    assert.ok(PLATFORM_MAP.xbox.validate(handle), `Invalid Xbox handle with seed: "${handle}"`)
  }
})

test('alliteration produces matching starting letters on two-word styles', () => {
  const opts = {
    ...DEFAULT_USERNAME_OPTIONS,
    style: 'gaming',
    separator: '-',
    caseStyle: 'lower',
    numberMode: 'none',
    alliterate: true,
    maxLength: 24,
  }

  for (let i = 0; i < 40; i++) {
    const handle = generateUsername(opts)
    const [first, second] = handle.split('-')
    assert.ok(first && second, `Expected two hyphenated words in "${handle}"`)
    assert.equal(first[0], second[0], `Expected alliteration in "${handle}"`)
  }
})

test('batch generator deduplicates handles in a batch', () => {
  const batch = generateUsernameBatch(DEFAULT_USERNAME_OPTIONS, 20)
  assert.equal(batch.length, 20)
  const unique = new Set(batch.map((v) => v.toLowerCase()))
  assert.equal(unique.size, 20)
})

test('platform compatibility checker enforces real platform quirks', () => {
  const underscoreHandle = 'cobalt_falcon'
  const compatIds = new Set(getCompatiblePlatforms(underscoreHandle).map((p) => p.id))
  assert.equal(compatIds.has('github'), false, 'GitHub disallows underscores')
  assert.equal(compatIds.has('xbox'), false, 'Xbox disallows underscores and >12 chars')
  assert.equal(compatIds.has('x'), true, 'X allows 13-char underscore handles')
  assert.equal(compatIds.has('reddit'), true, 'Reddit allows underscores')
  assert.equal(compatIds.has('discord'), true, 'Discord allows lowercase underscores')

  const shortAlnum = 'Velora42'
  const shortCompat = new Set(getCompatiblePlatforms(shortAlnum).map((p) => p.id))
  assert.equal(shortCompat.has('xbox'), true)
  assert.equal(shortCompat.has('github'), true)
  assert.equal(shortCompat.has('x'), true)
  assert.equal(shortCompat.has('discord'), false, 'Discord requires lowercase')
})

test('combination estimator and formatter return sensible positive values', () => {
  for (const style of STYLES) {
    const count = estimateCombinations({ ...DEFAULT_USERNAME_OPTIONS, style })
    assert.ok(count > 1000, `Expected rich combination space for ${style}, got ${count}`)
    assert.ok(formatCombinations(count).length > 0)
  }
})
