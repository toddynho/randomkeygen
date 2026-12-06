export type StrengthTier = 'Very Weak' | 'Weak' | 'Fair' | 'Good' | 'Strong' | 'Overkill'

export interface DetectedPattern {
  kind: 'common' | 'l33t' | 'keyboard' | 'sequence' | 'repeat' | 'year' | 'passphrase'
  label: string
  detail: string
  severity: 'danger' | 'warn' | 'good'
}

export interface KdfCrackEstimate {
  id: string
  name: string
  rateLabel: string
  guessesPerSecond: number
  timeLabel: string
  tier: 'danger' | 'warn' | 'ok' | 'best'
}

export interface PasswordStrengthReport {
  length: number
  charsetSize: number
  counts: {
    lowercase: number
    uppercase: number
    digits: number
    symbols: number
    spaces: number
  }
  rawBits: number
  effectiveBits: number
  score: number // 0..100
  meterSegments: number // 0..8
  tier: StrengthTier
  patterns: DetectedPattern[]
  checks: Array<{ label: string; passed: boolean }>
  recommendations: string[]
  crackEstimates: KdfCrackEstimate[]
}

const COMMON_BASES = new Set([
  'password', 'qwerty', 'qwertyuiop', 'admin', 'administrator', 'welcome',
  'letmein', 'monkey', 'dragon', 'baseball', 'football', 'soccer', 'basketball', 'hockey',
  'iloveyou', 'trustno1', 'sunshine', 'princess', 'master', 'shadow', 'superman', 'batman',
  'michael', 'jessica', 'ashley', 'joshua', 'daniel', 'matthew', 'andrew', 'amanda',
  'charlie', 'robert', 'thomas', 'jennifer', 'jordan', 'anthony', 'michelle', 'melissa',
  'ninja', 'mustang', 'access', 'login', 'secret', 'hunter', 'buster', 'harley', 'ranger',
  'tigger', 'pepper', 'ginger', 'cookie', 'coffee', 'summer', 'winter', 'spring', 'autumn',
  'flower', 'garden', 'purple', 'orange', 'silver', 'golden', 'yellow', 'diamond', 'angel',
  'heaven', 'killer', 'matrix', 'qwerty123', 'abc123', '123456', '12345678', '123456789',
  '1234567890', '000000', '111111', '654321', '987654', 'root', 'test', 'guest', 'default',
  'changeme', 'pass', 'freedom', 'whatever', 'computer', 'internet', 'security', 'account',
  'google', 'apple', 'amazon', 'netflix', 'spotify', 'discord', 'github', 'bitcoin',
  'crypto', 'wallet', 'banking', 'monday', 'friday', 'sunday', 'january', 'october',
  'december', 'november', 'pokemon', 'starwars', 'minecraft', 'fortnite', 'roblox',
  'troubador', 'qazwsx', 'zaq12wsx', '1qaz2wsx', 'asdfgh', 'zxcvbn',
])

const KEYBOARD_WALKS = [
  'qwertyuiop',
  'asdfghjkl',
  'zxcvbnm',
  '1234567890',
  '1qaz2wsx3edc4rfv',
  'qazwsxedcrfvtgb',
  'poiuytrewq',
  'lkjhgfdsa',
  'mnbvcxz',
  '0987654321',
]

function normalizeLeet(input: string): string {
  return input
    .toLowerCase()
    .replace(/@/g, 'a')
    .replace(/4/g, 'a')
    .replace(/3/g, 'e')
    .replace(/1/g, 'i')
    .replace(/!/g, 'i')
    .replace(/0/g, 'o')
    .replace(/\$/g, 's')
    .replace(/5/g, 's')
    .replace(/7/g, 't')
    .replace(/\+/g, 't')
}

function formatDuration(seconds: number): { label: string; tier: 'danger' | 'warn' | 'ok' | 'best' } {
  const year = 31_557_600
  const century = 100 * year
  const universe = 13.8e9 * year

  if (!Number.isFinite(seconds) || seconds >= universe) {
    return { label: 'Centuries+ (universe age+)', tier: 'best' }
  }
  if (seconds < 0.01) return { label: 'Instant (< 10 ms)', tier: 'danger' }
  if (seconds < 1) return { label: '< 1 second', tier: 'danger' }
  if (seconds < 60) {
    const n = Math.round(seconds)
    return { label: `~${n} ${n === 1 ? 'second' : 'seconds'}`, tier: 'danger' }
  }
  if (seconds < 3600) {
    const n = Math.round(seconds / 60)
    return { label: `~${n} ${n === 1 ? 'minute' : 'minutes'}`, tier: 'danger' }
  }
  if (seconds < 86400) {
    const n = Math.round(seconds / 3600)
    return { label: `~${n} ${n === 1 ? 'hour' : 'hours'}`, tier: 'danger' }
  }
  if (seconds < 30 * 86400) {
    const n = Math.round(seconds / 86400)
    return { label: `~${n} ${n === 1 ? 'day' : 'days'}`, tier: 'warn' }
  }
  if (seconds < year) {
    const n = Math.round(seconds / (30 * 86400))
    return { label: `~${n} ${n === 1 ? 'month' : 'months'}`, tier: 'warn' }
  }

  const years = seconds / year
  if (years < 100) {
    const n = Math.round(years)
    return { label: `~${n} ${n === 1 ? 'year' : 'years'}`, tier: 'ok' }
  }
  if (seconds < 1e6 * year) {
    const label =
      years >= 1000
        ? `~${Math.round(years / 1000).toLocaleString('en-US')}k years`
        : `~${Math.round(years).toLocaleString('en-US')} years`
    return { label, tier: years >= century ? 'best' : 'ok' }
  }
  if (years < 1e9) return { label: `~${(years / 1e6).toFixed(1)} million years`, tier: 'best' }
  return { label: `~${(years / 1e9).toFixed(1)} billion years`, tier: 'best' }
}

function hasSequentialRun(str: string, minLen = 4): string | null {
  const lower = str.toLowerCase()
  let asc = 1
  let desc = 1
  for (let i = 1; i < lower.length; i++) {
    const prev = lower.charCodeAt(i - 1)
    const curr = lower.charCodeAt(i)
    const isAlnum =
      ((prev >= 97 && prev <= 122) && (curr >= 97 && curr <= 122)) ||
      ((prev >= 48 && prev <= 57) && (curr >= 48 && curr <= 57))
    if (isAlnum && curr === prev + 1) {
      asc++
      desc = 1
      if (asc >= minLen) return lower.slice(i - asc + 1, i + 1)
    } else if (isAlnum && curr === prev - 1) {
      desc++
      asc = 1
      if (desc >= minLen) return lower.slice(i - desc + 1, i + 1)
    } else {
      asc = 1
      desc = 1
    }
  }
  return null
}

function findKeyboardWalk(str: string): string | null {
  const lower = str.toLowerCase()
  for (const walk of KEYBOARD_WALKS) {
    for (let len = Math.min(6, lower.length); len >= 4; len--) {
      for (let i = 0; i <= walk.length - len; i++) {
        const sub = walk.slice(i, i + len)
        if (lower.includes(sub)) return sub
      }
    }
  }
  return null
}

function detectPassphraseWords(password: string): string[] | null {
  const parts = password
    .trim()
    .split(/[-_.\s/]+/)
    .filter((w) => /^[a-zA-Z]{3,}$/.test(w))
  if (parts.length >= 4) {
    const unique = new Set(parts.map((w) => w.toLowerCase()))
    if (unique.size >= 4) return parts
  }
  return null
}

export function analyzePasswordStrength(password: string): PasswordStrengthReport {
  const counts = { lowercase: 0, uppercase: 0, digits: 0, symbols: 0, spaces: 0 }
  for (const ch of password) {
    if (ch >= 'a' && ch <= 'z') counts.lowercase++
    else if (ch >= 'A' && ch <= 'Z') counts.uppercase++
    else if (ch >= '0' && ch <= '9') counts.digits++
    else if (ch === ' ') counts.spaces++
    else counts.symbols++
  }

  let charsetSize = 0
  if (counts.lowercase > 0) charsetSize += 26
  if (counts.uppercase > 0) charsetSize += 26
  if (counts.digits > 0) charsetSize += 10
  if (counts.spaces > 0) charsetSize += 1
  if (counts.symbols > 0) charsetSize += 32

  const length = password.length
  const rawBits = length > 0 && charsetSize > 0 ? Math.round(length * Math.log2(charsetSize)) : 0
  const patterns: DetectedPattern[] = []

  if (length === 0) {
    return {
      length: 0,
      charsetSize: 0,
      counts,
      rawBits: 0,
      effectiveBits: 0,
      score: 0,
      meterSegments: 0,
      tier: 'Very Weak',
      patterns: [],
      checks: [
        { label: 'At least 12 characters', passed: false },
        { label: '16+ characters (recommended)', passed: false },
        { label: 'Mixed character classes', passed: false },
        { label: 'No common words or l33tspeak', passed: true },
        { label: 'No keyboard walks or sequences', passed: true },
      ],
      recommendations: [],
      crackEstimates: [],
    }
  }

  // Start effective entropy from raw entropy, then adjust for real-world attacker models
  let effectiveBits = rawBits
  const lower = password.toLowerCase()
  const deLeet = normalizeLeet(password)

  // 1. Check multi-word passphrase first
  const passphraseWords = detectPassphraseWords(password)
  if (passphraseWords) {
    // Credit ~10.5 bits per distinct natural word (conservative between 2048-word and 7776-word lists)
    const wordBits = Math.round(passphraseWords.length * 10.5)
    effectiveBits = Math.min(rawBits, Math.max(wordBits, Math.round(rawBits * 0.6)))
    patterns.push({
      kind: 'passphrase',
      label: `${passphraseWords.length}-word passphrase`,
      detail: 'Word-based passphrases are memorable and strong when chosen randomly (use 5–6+ EFF words for vaults).',
      severity: passphraseWords.length >= 5 ? 'good' : 'warn',
    })
  }

  // 2. Exact common password or common root + digits/symbols (including l33tspeak)
  const strippedCore = lower.replace(/^[^a-z]+|[^a-z]+$/g, '')
  const strippedDeLeet = deLeet.replace(/^[^a-z]+|[^a-z]+$/g, '')
  let foundCommon = false

  if (COMMON_BASES.has(lower) || COMMON_BASES.has(deLeet)) {
    foundCommon = true
    effectiveBits = Math.min(effectiveBits, 10)
    patterns.push({
      kind: !COMMON_BASES.has(lower) ? 'l33t' : 'common',
      label: !COMMON_BASES.has(lower) ? `L33tspeak password "${deLeet}"` : 'Top breached password',
      detail: 'Matches one of the most common leaked passwords tested in the first millisecond of any attack.',
      severity: 'danger',
    })
  } else if (strippedCore.length >= 4 && COMMON_BASES.has(strippedCore)) {
    foundCommon = true
    const extraChars = length - strippedCore.length
    effectiveBits = Math.min(effectiveBits, 12 + extraChars * 3)
    patterns.push({
      kind: 'common',
      label: `Common word "${strippedCore}"`,
      detail: 'Adding digits or symbols around a common base word is trivial for rule-based cracking (Hashcat rules).',
      severity: 'danger',
    })
  } else if (strippedDeLeet.length >= 4 && COMMON_BASES.has(strippedDeLeet)) {
    foundCommon = true
    const extraChars = length - strippedDeLeet.length
    effectiveBits = Math.min(effectiveBits, 14 + extraChars * 3)
    patterns.push({
      kind: 'l33t',
      label: `L33tspeak word "${strippedDeLeet}"`,
      detail: 'Attackers automatically reverse @→a, 0→o, 3→e, $→s, 1→i substitutions in cracking dictionaries.',
      severity: 'danger',
    })
  } else if (!passphraseWords) {
    // Substring match against common bases (plain or l33tspeak-normalized, longest match wins)
    let bestMatch = ''
    for (const base of COMMON_BASES) {
      if (base.length < 5) continue
      if ((lower.includes(base) || deLeet.includes(base)) && base.length > bestMatch.length) {
        bestMatch = base
      }
    }
    if (bestMatch) {
      foundCommon = true
      const isLeet = !lower.includes(bestMatch)
      const extraChars = Math.max(0, length - bestMatch.length)
      effectiveBits = Math.min(effectiveBits, 14 + extraChars * 3)
      patterns.push({
        kind: isLeet ? 'l33t' : 'common',
        label: isLeet ? `L33tspeak word "${bestMatch}"` : `Common dictionary word "${bestMatch}"`,
        detail: isLeet
          ? 'Attackers automatically reverse @→a, 0→o, 3→e, $→s, 1→i substitutions in cracking dictionaries.'
          : 'Predictable dictionary words reduce real entropy far below raw character length.',
        severity: 'danger',
      })
    }
  }

  // 3. Keyboard walk detection
  const walk = findKeyboardWalk(password)
  if (walk) {
    effectiveBits = Math.max(8, effectiveBits - walk.length * 5)
    patterns.push({
      kind: 'keyboard',
      label: `Keyboard pattern "${walk}"`,
      detail: 'Adjacent keyboard rows are built into every standard cracking wordlist.',
      severity: 'danger',
    })
  }

  // 4. Sequential run detection (1234, abcd)
  const seq = hasSequentialRun(password, 4)
  if (seq && seq !== walk) {
    effectiveBits = Math.max(8, effectiveBits - seq.length * 4)
    patterns.push({
      kind: 'sequence',
      label: `Sequence "${seq}"`,
      detail: 'Sequential letters or digits add almost zero guessing difficulty.',
      severity: 'warn',
    })
  }

  // 5. Repeated characters or repeated halves (e.g. "aaaa", "passpass")
  const repeatMatch = password.match(/(.)\1{2,}/)
  const repeatedChunk = length >= 6 && password.match(/^(.{2,})\1+$/)
  if (repeatMatch || repeatedChunk) {
    effectiveBits = Math.max(8, Math.round(effectiveBits * 0.6))
    patterns.push({
      kind: 'repeat',
      label: repeatedChunk ? 'Repeated chunk' : `Repeated "${repeatMatch![0]}"`,
      detail: 'Repetition inflates password length without adding real randomness.',
      severity: 'warn',
    })
  }

  // 6. Year / birth-year detection
  const yearMatch = password.match(/(?:19[4-9]\d|20[0-3]\d)/)
  if (yearMatch) {
    effectiveBits = Math.max(10, effectiveBits - 12)
    patterns.push({
      kind: 'year',
      label: `Year pattern "${yearMatch[0]}"`,
      detail: '4-digit years (1940–2039) carry only ~6.5 bits of entropy instead of 13.3 bits.',
      severity: 'warn',
    })
  }

  // 7. Single-char diversity floor (e.g., "a1a1a1a1")
  const uniqueChars = new Set(password).size
  if (length >= 6 && uniqueChars / length < 0.45) {
    effectiveBits = Math.min(effectiveBits, Math.round(uniqueChars * Math.log2(Math.max(2, charsetSize))))
  }

  // Clamp cleanly
  effectiveBits = Math.max(0, Math.min(rawBits, Math.round(effectiveBits)))

  // Score (0..100) and 8-segment meter based on effectiveBits
  const score = Math.min(100, Math.round((effectiveBits / 100) * 100))
  const meterSegments =
    effectiveBits === 0 ? 0 : Math.max(1, Math.min(8, Math.round((Math.min(effectiveBits, 112) / 112) * 8)))

  let tier: StrengthTier
  if (effectiveBits < 28) tier = 'Very Weak'
  else if (effectiveBits < 45) tier = 'Weak'
  else if (effectiveBits < 60) tier = 'Fair'
  else if (effectiveBits < 78) tier = 'Good'
  else if (effectiveBits < 100) tier = 'Strong'
  else tier = 'Overkill'

  const classCount =
    (counts.lowercase > 0 ? 1 : 0) +
    (counts.uppercase > 0 ? 1 : 0) +
    (counts.digits > 0 ? 1 : 0) +
    (counts.symbols > 0 ? 1 : 0)

  const checks = [
    { label: 'At least 12 characters', passed: length >= 12 },
    { label: '16+ characters (recommended)', passed: length >= 16 },
    { label: '3+ character classes or passphrase', passed: classCount >= 3 || Boolean(passphraseWords) },
    { label: 'No common words or l33tspeak', passed: !foundCommon },
    { label: 'No keyboard walks, sequences, or years', passed: !walk && !seq && !yearMatch },
  ]

  const recommendations: string[] = []
  if (foundCommon) recommendations.push('Replace common words and l33tspeak with truly random characters or EFF Diceware words.')
  if (walk || seq) recommendations.push('Remove keyboard patterns and sequential characters.')
  if (yearMatch) recommendations.push('Avoid 4-digit years or dates — attackers test them first.')
  if (length < 12) recommendations.push('Increase length to at least 12 characters (16+ for email, banking, and password managers).')
  else if (length < 16 && !passphraseWords) recommendations.push('Step up to 16+ random characters for long-term offline protection.')
  if (classCount < 3 && !passphraseWords) recommendations.push('Mix uppercase, lowercase, digits, and symbols — or use a 5–6 word EFF passphrase.')
  if (recommendations.length === 0) {
    recommendations.push('Strong structure — make sure this password is unique to one account and saved in a password manager.')
  }

  // 4-tier realistic crack-time estimates (average = 50% of search space = 2^(bits - 1))
  const avgGuesses = Math.pow(2, Math.max(0, effectiveBits - 1))
  const models: Array<{ id: string; name: string; rateLabel: string; gps: number }> = [
    { id: 'online', name: 'Online rate-limited login', rateLabel: '100 guesses / hour', gps: 100 / 3600 },
    { id: 'fast', name: 'Leaked fast hash (MD5 / NTLM)', rateLabel: '100B guesses / sec (GPU rig)', gps: 1e11 },
    { id: 'pbkdf2', name: 'PBKDF2-600k / bcrypt vault', rateLabel: '1M guesses / sec', gps: 1e6 },
    { id: 'argon2', name: 'Argon2id modern vault', rateLabel: '50k guesses / sec', gps: 5e4 },
  ]

  const crackEstimates: KdfCrackEstimate[] = models.map((m) => {
    const formatted = formatDuration(avgGuesses / m.gps)
    return {
      id: m.id,
      name: m.name,
      rateLabel: m.rateLabel,
      guessesPerSecond: m.gps,
      timeLabel: formatted.label,
      tier: formatted.tier,
    }
  })

  return {
    length,
    charsetSize,
    counts,
    rawBits,
    effectiveBits,
    score,
    meterSegments,
    tier,
    patterns,
    checks,
    recommendations,
    crackEstimates,
  }
}
