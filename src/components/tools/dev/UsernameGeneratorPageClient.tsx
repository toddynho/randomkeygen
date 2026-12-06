import { useState, useEffect, useCallback, useMemo, useRef } from 'react'
import { tokenizeSecret } from '@/lib/syntax-color'
import {
  CONCRETE_PLATFORMS,
  DEFAULT_USERNAME_OPTIONS,
  PLATFORM_MAP,
  PRESET_PLATFORMS,
  applyPlatformPreset,
  estimateCombinations,
  formatCombinations,
  generateUsername,
  generateUsernameBatch,
  getCompatiblePlatforms,
  getVocabularySize,
  normalizeOptionsForPlatform,
  sanitizeKeyword,
  type KeywordPosition,
  type NumberMode,
  type PlatformId,
  type PlatformRule,
  type UsernameCase,
  type UsernameOptions,
  type UsernameSeparator,
  type UsernameStyle,
} from '@/lib/username-generator'
import {
  GeneratorLayout,
  Toast,
  useToast,
  useRegenerateHotkey,
  downloadCsv,
} from '@/components/preact'

export interface UsernameFaqItem {
  q: string
  a: string
}

export const USERNAME_FAQS: readonly UsernameFaqItem[] = [
  {
    q: 'Are usernames generated here stored, logged, or sent over the network?',
    a: 'No. Every handle is generated locally in your browser using the Web Crypto API (crypto.getRandomValues) with unbiased rejection sampling. RandomKeygen never logs, stores, or checks your handles against external servers unless you explicitly click an external platform check link.',
  },
  {
    q: 'Why does the 4-digit number option skip 1940–2029?',
    a: 'Adding your birth year (like 1994 or 2002) is one of the easiest ways to leak personal age metadata and weaken security questions. When you pick 4-digit suffixes, RandomKeygen automatically skips 1940–2029 so your random handle never resembles a birth year.',
  },
  {
    q: 'Should I reuse the same username across different websites?',
    a: 'Only for accounts you intentionally want publicly linked (like your GitHub, personal site, and developer profile). For forums, gaming, shopping, and private communities, reusing one handle lets anyone correlate your accounts in seconds with automated OSINT tools.',
  },
  {
    q: 'Why do GitHub, X, Discord, and Xbox reject certain usernames?',
    a: 'Each platform enforces its own character and length rules: GitHub allows hyphens but bans underscores; X caps handles at 15 characters and bans hyphens and periods; Discord and Instagram require lowercase; Xbox Gamertags cap modern handles at 12 alphanumeric characters starting with a letter. Selecting a platform preset automatically guarantees valid output.',
  },
  {
    q: 'Is a random username the same as a strong password?',
    a: 'No. Usernames are public identifiers visible in URLs, leaderboards, and comments — they provide zero login security on their own. Always pair every new username with a unique random password or EFF passphrase stored in a password manager.',
  },
] as const

const STYLE_OPTIONS: ReadonlyArray<{
  id: UsernameStyle
  label: string
  tagline: string
  examples: string
  description: string
}> = [
  {
    id: 'gaming',
    label: 'Gaming',
    tagline: 'Bold & punchy',
    examples: 'CobaltFalcon42, ObsidianViper, LunarKestrel',
    description: 'High-impact adjective + creature, myth, or sci-fi noun pairs built for Twitch, Xbox, PlayStation, Steam, and esports.',
  },
  {
    id: 'professional',
    label: 'Professional',
    tagline: 'Clean & dev-ready',
    examples: 'meridian-labs, cedar_dev, kernel.works',
    description: 'Minimalist domain, nature, and engineering roots paired with modern craft suffixes for GitHub, portfolios, and work profiles.',
  },
  {
    id: 'memorable',
    label: 'Memorable',
    tagline: 'Friendly & spellable',
    examples: 'AmberOtter, crisp-maple-48, sunny.finch',
    description: 'Warm, concrete, easy-to-spell everyday words you can read aloud over the phone without phonetic alphabet spelling.',
  },
  {
    id: 'brandable',
    label: 'Brandable',
    tagline: 'Short invented words',
    examples: 'Velora, kestrin, Zorak, Solari',
    description: 'Short, pronounceable 6–10 character coined handles that fit tight 12–15 char limits (Xbox, X) without needing numbers.',
  },
  {
    id: 'burner',
    label: 'Burner / Privacy',
    tagline: 'Zero-PII aliases',
    examples: 'relay.k7m4x2, cobalt-heron-481, vault.9p3w',
    description: 'Compartmentalized, unlinkable handles and email aliases for throwaway accounts, forums, and SimpleLogin / Fastmail masks.',
  },
]

const SEPARATOR_CHOICES: ReadonlyArray<{ value: UsernameSeparator; label: string }> = [
  { value: '', label: 'None (WordWord)' },
  { value: '_', label: 'Underscore (_)' },
  { value: '-', label: 'Hyphen (-)' },
  { value: '.', label: 'Period (.)' },
]

const CASE_CHOICES: ReadonlyArray<{ value: UsernameCase; label: string }> = [
  { value: 'pascal', label: 'PascalCase' },
  { value: 'camel', label: 'camelCase' },
  { value: 'lower', label: 'lowercase' },
  { value: 'upper', label: 'UPPERCASE' },
]

const NUMBER_CHOICES: ReadonlyArray<{ value: NumberMode; label: string }> = [
  { value: 'none', label: 'Off' },
  { value: '2', label: '2 digits (10–99)' },
  { value: '3', label: '3 digits (100–999)' },
  { value: '4', label: '4 digits (no birth years)' },
]

const OPSEC_STEPS = [
  {
    n: '01',
    title: 'Compartmentalize by identity tier',
    body: 'Keep your public career handle (GitHub, LinkedIn) separate from gaming, hobby forums, and sensitive accounts.',
  },
  {
    n: '02',
    title: 'Strip personal metadata',
    body: 'Avoid real initials, city codes, pet names, and 4-digit birth years that expose identity or hint at security answers.',
  },
  {
    n: '03',
    title: 'Pair burner handles with email aliases',
    body: 'Use the Email Alias preset with SimpleLogin, Fastmail, or iCloud Hide My Email so breaches cannot link accounts by email.',
  },
  {
    n: '04',
    title: 'Save handle + unique password together',
    body: 'Store every unique username alongside a randomly generated 16+ character password inside your password manager.',
  },
] as const

const RELATED_CARDS = [
  {
    href: '/username-ideas',
    title: 'Username Ideas Explorer →',
    subtitle: 'Browse 95+ curated gaming, dev & aesthetic handles',
  },
  {
    href: '/password',
    title: 'Random Password Generator →',
    subtitle: 'Pair your handle with a unique 16–32 char password',
  },
  {
    href: '/passphrase',
    title: 'EFF Passphrase Generator →',
    subtitle: 'Memorable 7,776-word Diceware passphrases',
  },
] as const

const breadcrumbItems = [
  { name: 'Home', url: '/' },
  { name: 'Password Generators', url: '/passwords' },
  { name: 'Username Generator', url: '/username-generator' },
]

function explainPlatformRejection(username: string, rule: PlatformRule): string {
  if (username.length < rule.minLength) return `Too short (min ${rule.minLength} chars)`
  if (username.length > rule.maxLength) return `Too long (max ${rule.maxLength} chars)`
  if (!rule.allowsUppercase && /[A-Z]/.test(username)) return 'Lowercase only'
  if (username.includes('.') && !rule.allowedSeparators.includes('.')) return 'Periods not allowed'
  if (username.includes('-') && !rule.allowedSeparators.includes('-')) return 'Hyphens not allowed'
  if (username.includes('_') && !rule.allowedSeparators.includes('_')) return 'Underscores not allowed'
  if (rule.id === 'roblox' && (username.match(/_/g)?.length ?? 0) > 1) return 'Max 1 underscore'
  if ((rule.id === 'xbox' || rule.id === 'psn') && !/^[a-zA-Z]/.test(username)) return 'Must start with a letter'
  return rule.quirk
}

function buildUsernamesCsv(values: string[], platformName: string, style: UsernameStyle): string {
  const header = 'username,length,style,platform_preset'
  const rows = values.map((v) => `"${v.replace(/"/g, '""')}",${v.length},${style},"${platformName}"`)
  return [header, ...rows].join('\n')
}

function renderColoredHandle(value: string) {
  const tokens = tokenizeSecret(value)
  return tokens.map((token, idx) =>
    token.kind === 'text' ? (
      token.text
    ) : (
      <span key={idx} className={token.kind === 'digit' ? 'syn-d' : 'syn-s'}>
        {token.text}
      </span>
    ),
  )
}

export interface UsernameGeneratorPageClientProps {
  initialValues?: string[]
}

export default function UsernameGeneratorPageClient({
  initialValues,
}: UsernameGeneratorPageClientProps) {
  const [options, setOptions] = useState<UsernameOptions>(DEFAULT_USERNAME_OPTIONS)
  const [batchCount, setBatchCount] = useState<number>(8)
  const [bulkQty, setBulkQty] = useState<string>('25')
  const [values, setValues] = useState<string[]>(() =>
    initialValues && initialValues.length > 0
      ? initialValues
      : Array.from({ length: 8 }, () => ''),
  )
  const [selectedHandle, setSelectedHandle] = useState<string>(() => initialValues?.[0] ?? '')
  const [shortlist, setShortlist] = useState<string[]>([])
  const [copiedKey, setCopiedKey] = useState<string | null>(null)
  const [copiedAll, setCopiedAll] = useState(false)
  const [toastMessage, flash] = useToast()

  const copyTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const copyAllTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  useEffect(() => {
    return () => {
      clearTimeout(copyTimer.current)
      clearTimeout(copyAllTimer.current)
    }
  }, [])

  const normalizedOptions = useMemo(() => normalizeOptionsForPlatform(options), [options])
  const activePlatform = PLATFORM_MAP[normalizedOptions.platform] ?? PLATFORM_MAP.any

  const generateAll = useCallback(
    (opts: UsernameOptions = normalizedOptions, count: number = batchCount) => {
      const next = generateUsernameBatch(opts, count)
      setValues(next)
      setSelectedHandle(next[0] ?? '')
    },
    [normalizedOptions, batchCount],
  )

  // Always regenerate with local Web Crypto on mount & whenever options change
  useEffect(() => {
    generateAll(normalizedOptions, batchCount)
  }, [normalizedOptions, batchCount, generateAll])

  const handleRegenerateAll = useCallback(() => {
    generateAll(normalizedOptions, batchCount)
    flash('Generated fresh usernames')
  }, [generateAll, normalizedOptions, batchCount, flash])

  useRegenerateHotkey(handleRegenerateAll)

  const handleRegenerateRow = useCallback(
    (index: number) => {
      setValues((current) => {
        const next = [...current]
        const existingLower = new Set(current.map((v) => v.toLowerCase()))
        let replacement = generateUsername(normalizedOptions)
        for (let i = 0; i < 10 && existingLower.has(replacement.toLowerCase()); i++) {
          replacement = generateUsername(normalizedOptions)
        }
        const wasSelected = current[index] === selectedHandle
        next[index] = replacement
        if (wasSelected) {
          setSelectedHandle(replacement)
        }
        return next
      })
    },
    [normalizedOptions, selectedHandle],
  )

  const copyText = useCallback(
    async (text: string, key: string, label = 'Copied') => {
      if (!text) return
      try {
        await navigator.clipboard.writeText(text)
        clearTimeout(copyTimer.current)
        setCopiedKey(key)
        copyTimer.current = setTimeout(() => setCopiedKey(null), 1400)
        flash(`${label}: ${text.length > 26 ? `${text.slice(0, 26)}…` : text}`)
      } catch (err) {
        console.error('Failed to copy:', err)
      }
    },
    [flash],
  )

  const handleCopyAll = useCallback(async () => {
    const nonEmpty = values.filter(Boolean)
    if (nonEmpty.length === 0) return
    try {
      await navigator.clipboard.writeText(nonEmpty.join('\n'))
      clearTimeout(copyAllTimer.current)
      setCopiedAll(true)
      copyAllTimer.current = setTimeout(() => setCopiedAll(false), 1600)
      flash(`Copied ${nonEmpty.length} usernames`)
    } catch (err) {
      console.error('Failed to copy all usernames:', err)
    }
  }, [values, flash])

  const handleExportCsv = useCallback(() => {
    const count = parseInt(bulkQty, 10) || 25
    const exported = generateUsernameBatch(normalizedOptions, count)
    const csv = buildUsernamesCsv(exported, activePlatform.name, normalizedOptions.style)
    downloadCsv(csv, `usernames-${normalizedOptions.platform}-${normalizedOptions.style}.csv`)
    flash(`Exported ${exported.length} usernames to CSV`)
  }, [bulkQty, normalizedOptions, activePlatform.name, flash])

  const toggleShortlist = useCallback(
    (handle: string) => {
      if (!handle) return
      setShortlist((prev) => {
        if (prev.includes(handle)) {
          return prev.filter((item) => item !== handle)
        }
        flash(`Saved ${handle} to shortlist`)
        return [handle, ...prev].slice(0, 24)
      })
    },
    [flash],
  )

  const handleSelectPlatform = useCallback((platformId: PlatformId, scrollUp = false) => {
    setOptions((prev) => applyPlatformPreset(prev, platformId))
    if (scrollUp && typeof document !== 'undefined') {
      document.getElementById('generator')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }, [])

  const handleSelectStyle = useCallback((style: UsernameStyle, scrollUp = false) => {
    setOptions((prev) => ({ ...prev, style }))
    if (scrollUp && typeof document !== 'undefined') {
      document.getElementById('generator')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }, [])

  const inspectedHandle = selectedHandle || values[0] || ''
  const inspectedCompat = useMemo(() => {
    if (!inspectedHandle) return new Set<PlatformId>()
    return new Set(getCompatiblePlatforms(inspectedHandle).map((p) => p.id))
  }, [inspectedHandle])

  const checkablePlatforms = useMemo(() => {
    if (!inspectedHandle) return []
    return CONCRETE_PLATFORMS.filter((p) => p.checkUrl && inspectedCompat.has(p.id))
  }, [inspectedHandle, inspectedCompat])

  const combinations = useMemo(() => estimateCombinations(normalizedOptions), [normalizedOptions])
  const vocabLabel = useMemo(() => getVocabularySize(normalizedOptions.style), [normalizedOptions.style])
  const cleanSeed = sanitizeKeyword(options.keyword)
  const sliderMax = Math.min(30, activePlatform.maxLength)
  const sliderMin = Math.max(6, activePlatform.minLength)

  return (
    <GeneratorLayout
      title="Username Generator"
      description="Create unique, platform-ready usernames for gaming, GitHub, Discord, social media, and privacy burner aliases. Generated locally with Web Crypto — never logged or transmitted."
      breadcrumbItems={breadcrumbItems}
    >
      {/* Unified frosted-glass .unit generator */}
      <section className="glass card unit">
        {/* Top bar: Card title + Copy all / Regenerate */}
        <div className="unit-head">
          <h2>Generated usernames</h2>
          <span className="spacer" aria-hidden="true" />
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopyAll}
              className={`btn-sm ${copiedAll ? 'border-[var(--accent-border)] text-[var(--accent-strong)]' : ''}`}
            >
              {copiedAll ? 'Copied ✓' : 'Copy all'}
            </button>
            <button type="button" onClick={handleRegenerateAll} className="btn-dark">
              ↻ Regenerate
            </button>
          </div>
        </div>

        {/* Compact controls bar */}
        <div className="unit-controls space-y-3">
          {/* Platform preset pills */}
          <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-[58px_minmax(0,1fr)] sm:items-center sm:gap-2">
            <span className="text-[12.5px] font-semibold text-[var(--muted)]">Platform</span>
            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Platform presets">
              {PRESET_PLATFORMS.map((preset) => {
                const active = normalizedOptions.platform === preset.id
                return (
                  <button
                    key={preset.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => handleSelectPlatform(preset.id)}
                    className={`min-h-[32px] rounded-[8px] border px-2.5 py-1 text-[12.5px] font-semibold transition-colors ${
                      active
                        ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-foreground)]'
                        : 'border-[var(--border-strong)] bg-[var(--glass-subtle)] text-[var(--body)] hover:border-[var(--accent)] hover:text-[var(--foreground)]'
                    }`}
                  >
                    {preset.shortName}
                  </button>
                )
              })}
            </div>
          </div>

          {/* Style switcher pills */}
          <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-[58px_minmax(0,1fr)] sm:items-center sm:gap-2">
            <span className="text-[12.5px] font-semibold text-[var(--muted)]">Style</span>
            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Username style">
              {STYLE_OPTIONS.map((item) => {
                const active = normalizedOptions.style === item.id
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => handleSelectStyle(item.id)}
                    className={`min-h-[32px] rounded-[8px] border px-2.5 py-1 text-[12.5px] font-semibold transition-colors ${
                      active
                        ? 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent-strong)]'
                        : 'border-[var(--border-strong)] bg-[var(--input-bg)] text-[var(--body)] hover:border-[var(--accent)] hover:text-[var(--foreground)]'
                    }`}
                  >
                    {item.label}
                  </button>
                )
              })}
            </div>
          </div>

          {/* Seed word + formatting controls */}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2.5">
            {/* Optional keyword / seed */}
            <div className="flex min-w-[215px] flex-1 items-center gap-1.5">
              <label htmlFor="ug-keyword" className="shrink-0 text-[13px] font-semibold text-[var(--foreground)]">
                Keyword
              </label>
              <div className="relative flex flex-1 items-center">
                <input
                  id="ug-keyword"
                  type="text"
                  value={options.keyword}
                  maxLength={20}
                  onInput={(e) =>
                    setOptions((prev) => ({
                      ...prev,
                      keyword: (e.currentTarget as HTMLInputElement).value,
                    }))
                  }
                  placeholder="Optional (e.g. synth, todd)"
                  className="w-full rounded-[8px] border border-[var(--border-strong)] bg-[var(--input-bg)] px-2.5 py-1.5 pr-7 text-[13px] text-[var(--foreground)] placeholder:text-[var(--muted)] focus:border-[var(--accent)] focus:outline-none"
                />
                {options.keyword && (
                  <button
                    type="button"
                    aria-label="Clear keyword"
                    onClick={() => setOptions((prev) => ({ ...prev, keyword: '' }))}
                    className="absolute right-1.5 grid h-6 w-6 place-items-center rounded text-[13px] text-[var(--muted)] hover:text-[var(--foreground)]"
                  >
                    ×
                  </button>
                )}
              </div>
              {cleanSeed && (
                <select
                  aria-label="Keyword placement"
                  value={options.keywordPosition}
                  onChange={(e) =>
                    setOptions((prev) => ({
                      ...prev,
                      keywordPosition: (e.currentTarget as HTMLSelectElement).value as KeywordPosition,
                    }))
                  }
                  className="unit-select"
                >
                  <option value="auto">Auto</option>
                  <option value="start">Start</option>
                  <option value="end">End</option>
                </select>
              )}
            </div>

            {/* Max length slider */}
            <div className="flex min-w-[190px] flex-1 items-center gap-2">
              <label htmlFor="ug-maxlen" className="shrink-0 text-[13px] font-semibold text-[var(--foreground)]">
                Max len
              </label>
              <input
                id="ug-maxlen"
                type="range"
                min={sliderMin}
                max={sliderMax}
                step={1}
                value={normalizedOptions.maxLength}
                onInput={(e) =>
                  setOptions((prev) => ({
                    ...prev,
                    maxLength: Number((e.currentTarget as HTMLInputElement).value),
                  }))
                }
                className="min-h-7 min-w-[76px] flex-1 cursor-pointer accent-[var(--accent)]"
              />
              <span className="w-[46px] shrink-0 text-right font-mono text-[12.5px] font-semibold text-[var(--foreground)]">
                ≤{normalizedOptions.maxLength}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-x-3.5 gap-y-2.5">
            {/* Separator */}
            <div className="flex items-center gap-1.5">
              <label htmlFor="ug-sep" className="text-[13px] font-semibold text-[var(--foreground)]">
                Separator
              </label>
              <select
                id="ug-sep"
                value={normalizedOptions.separator}
                onChange={(e) =>
                  setOptions((prev) => ({
                    ...prev,
                    separator: (e.currentTarget as HTMLSelectElement).value as UsernameSeparator,
                  }))
                }
                className="unit-select"
              >
                {SEPARATOR_CHOICES.map((choice) => {
                  const allowed = activePlatform.allowedSeparators.includes(choice.value)
                  return (
                    <option key={choice.value || 'none'} value={choice.value} disabled={!allowed}>
                      {choice.label}
                      {!allowed ? ' (unsupported)' : ''}
                    </option>
                  )
                })}
              </select>
            </div>

            {/* Case */}
            <div className="flex items-center gap-1.5">
              <label htmlFor="ug-case" className="text-[13px] font-semibold text-[var(--foreground)]">
                Case
              </label>
              <select
                id="ug-case"
                value={normalizedOptions.caseStyle}
                disabled={!activePlatform.allowsUppercase}
                title={
                  activePlatform.allowsUppercase
                    ? 'Choose letter casing'
                    : `${activePlatform.name} requires lowercase handles`
                }
                onChange={(e) =>
                  setOptions((prev) => ({
                    ...prev,
                    caseStyle: (e.currentTarget as HTMLSelectElement).value as UsernameCase,
                  }))
                }
                className="unit-select disabled:opacity-65"
              >
                {CASE_CHOICES.map((choice) => (
                  <option key={choice.value} value={choice.value}>
                    {choice.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Numbers */}
            <div className="flex items-center gap-1.5">
              <label htmlFor="ug-nums" className="text-[13px] font-semibold text-[var(--foreground)]">
                Numbers
              </label>
              <select
                id="ug-nums"
                value={normalizedOptions.numberMode}
                onChange={(e) =>
                  setOptions((prev) => ({
                    ...prev,
                    numberMode: (e.currentTarget as HTMLSelectElement).value as NumberMode,
                  }))
                }
                className="unit-select"
              >
                {NUMBER_CHOICES.map((choice) => (
                  <option key={choice.value} value={choice.value}>
                    {choice.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Batch size */}
            <div className="flex items-center gap-1.5">
              <label htmlFor="ug-count" className="text-[13px] font-semibold text-[var(--foreground)]">
                Count
              </label>
              <select
                id="ug-count"
                value={batchCount}
                onChange={(e) => setBatchCount(Number((e.currentTarget as HTMLSelectElement).value))}
                className="unit-select"
              >
                <option value={6}>6</option>
                <option value={8}>8</option>
                <option value={12}>12</option>
                <option value={16}>16</option>
              </select>
            </div>

            {/* Alliteration toggle */}
            {normalizedOptions.style !== 'brandable' && (
              <label className="inline-flex min-h-[34px] cursor-pointer items-center gap-2 rounded-[8px] border border-[var(--border-strong)] bg-[var(--input-bg)] px-2.5 text-[12.5px] font-medium text-[var(--foreground)] transition-colors hover:border-[var(--accent)]">
                <input
                  type="checkbox"
                  checked={options.alliterate}
                  onChange={(e) =>
                    setOptions((prev) => ({
                      ...prev,
                      alliterate: (e.currentTarget as HTMLInputElement).checked,
                    }))
                  }
                  className="h-3.5 w-3.5 accent-[var(--accent)]"
                />
                <span>Alliterate</span>
              </label>
            )}
          </div>

          {/* Active platform rule hint */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--hairline)] pt-2 text-[12.5px] text-[var(--muted)]">
            <span>
              <strong className="font-semibold text-[var(--foreground)]">{activePlatform.name}:</strong>{' '}
              {activePlatform.rulesSummary} · {activePlatform.quirk}
            </span>
            {normalizedOptions.numberMode === '4' && (
              <span className="font-medium text-[var(--accent-strong)]">
                Skips 1940–2029 birth-year range
              </span>
            )}
          </div>
        </div>

        {/* Generated usernames rows */}
        <ul className="unit-rows rows" aria-label="Generated usernames">
          {values.map((handle, index) => {
            const isSelected = handle !== '' && handle === inspectedHandle
            const isPinned = handle !== '' && shortlist.includes(handle)
            const isCopied = copiedKey === `row-${index}`
            const compatCount = handle ? getCompatiblePlatforms(handle).length : 0

            return (
              <li
                key={index}
                onClick={() => {
                  if (!handle) return
                  setSelectedHandle(handle)
                  void copyText(handle, `row-${index}`, 'Copied')
                }}
                className={`unit-row group ${isSelected ? 'is-selected' : ''} ${isCopied ? 'is-copied' : ''}`}
              >
                <code className="unit-val secret-val min-w-0 flex-1 overflow-x-auto whitespace-nowrap font-mono text-[15.5px] leading-snug text-[var(--foreground)]">
                  {handle ? renderColoredHandle(handle) : '\u00a0'}
                </code>

                {handle && (
                  <span
                    className="hidden shrink-0 items-center gap-1.5 font-mono text-[11.5px] text-[var(--muted)] sm:inline-flex"
                    title={`Length: ${handle.length} chars · Compatible with ${compatCount} of ${CONCRETE_PLATFORMS.length} platforms`}
                  >
                    <span>{handle.length} ch</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {compatCount}/{CONCRETE_PLATFORMS.length}
                    </span>
                  </span>
                )}

                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      toggleShortlist(handle)
                    }}
                    aria-label={isPinned ? `Remove ${handle} from shortlist` : `Save ${handle} to shortlist`}
                    aria-pressed={isPinned}
                    title={isPinned ? 'Saved to shortlist' : 'Save to shortlist'}
                    className={`grid h-8 w-8 place-items-center rounded-[8px] text-[14px] transition-colors hover:bg-[var(--tint-neutral)] ${
                      isPinned
                        ? 'text-[var(--accent-strong)]'
                        : 'text-[var(--muted)] hover:text-[var(--accent-strong)]'
                    }`}
                  >
                    {isPinned ? '★' : '☆'}
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      handleRegenerateRow(index)
                    }}
                    aria-label={`Regenerate username ${index + 1}`}
                    title="Regenerate this username"
                    className="grid h-8 w-8 place-items-center rounded-[8px] text-[13px] text-[var(--muted)] transition-colors hover:bg-[var(--tint-neutral)] hover:text-[var(--accent-strong)]"
                  >
                    ↻
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      if (!handle) return
                      setSelectedHandle(handle)
                      void copyText(handle, `row-${index}`, 'Copied')
                    }}
                    aria-label={`Copy username ${index + 1}`}
                    className={`unit-copy inline-flex h-8 min-w-[66px] items-center justify-center rounded-[8px] px-2 text-[12.5px] font-semibold transition-colors hover:bg-[var(--tint-neutral)] hover:text-[var(--accent-strong)] ${
                      isCopied
                        ? 'text-[var(--accent-strong)]'
                        : 'text-[var(--muted-foreground)] group-hover:text-[var(--foreground)]'
                    }`}
                  >
                    {isCopied ? 'Copied ✓' : 'Copy'}
                  </button>
                </div>
              </li>
            )
          })}
        </ul>

        {/* Pinned Shortlist Tray (shown whenever user stars >= 1 handle) */}
        {shortlist.length > 0 && (
          <div className="border-t border-[var(--hairline)] bg-[var(--accent-soft)] px-5 py-3.5">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11.5px] font-bold uppercase tracking-[0.06em] text-[var(--accent-strong)]">
                ★ Pinned Shortlist ({shortlist.length}) — stays saved while you regenerate
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void copyText(shortlist.join('\n'), 'shortlist-all', 'Copied shortlist')}
                  className="btn-sm"
                >
                  Copy shortlist
                </button>
                <button
                  type="button"
                  onClick={() => setShortlist([])}
                  className="text-[12px] font-semibold text-[var(--muted)] hover:text-[var(--foreground)]"
                >
                  Clear
                </button>
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {shortlist.map((saved) => (
                <span
                  key={saved}
                  className="inline-flex items-center gap-1 rounded-[8px] border border-[var(--accent-border)] bg-[var(--glass-lite)] px-2.5 py-1 font-mono text-[12.5px] text-[var(--foreground)]"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedHandle(saved)
                      void copyText(saved, `pin-${saved}`, 'Copied')
                    }}
                    className="hover:text-[var(--accent-strong)]"
                    title="Click to copy & inspect"
                  >
                    {saved}
                  </button>
                  <button
                    type="button"
                    aria-label={`Remove ${saved} from shortlist`}
                    onClick={() => toggleShortlist(saved)}
                    className="ml-0.5 text-[var(--muted)] hover:text-[var(--danger-text)]"
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Live Handle Inspector & Platform Compatibility Band */}
        {inspectedHandle && (
          <div className="border-t border-[var(--hairline)] bg-[var(--glass-subtle)] px-5 py-3.5">
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11.5px] font-bold uppercase tracking-[0.06em] text-[var(--muted)]">
                Platform Fit ·{' '}
                <code className="font-mono text-[12.5px] font-semibold normal-case tracking-normal text-[var(--foreground)]">
                  @{inspectedHandle}
                </code>{' '}
                <span className="normal-case tracking-normal font-medium text-[var(--muted)]">
                  ({inspectedHandle.length} chars · fits {inspectedCompat.size}/{CONCRETE_PLATFORMS.length})
                </span>
              </span>
              <a
                href="/password"
                className="text-[12px] font-semibold text-[var(--link)] hover:text-[var(--link-hover)] hover:underline"
              >
                Pair with a strong password →
              </a>
            </div>

            {/* 12 platform compatibility badges */}
            <div className="flex flex-wrap gap-1.5">
              {CONCRETE_PLATFORMS.map((rule) => {
                const ok = inspectedCompat.has(rule.id)
                const reason = ok ? `${rule.name}: valid (${rule.rulesSummary})` : `${rule.name}: ${explainPlatformRejection(inspectedHandle, rule)}`
                return (
                  <span
                    key={rule.id}
                    title={reason}
                    className={`inline-flex items-center gap-1 rounded-[7px] border px-2 py-0.5 text-[11.5px] font-semibold ${
                      ok
                        ? 'border-[var(--ok-border)] bg-[var(--ok-bg)] text-[var(--ok-text)]'
                        : 'border-[var(--hairline)] bg-[var(--glass-subtle)] text-[var(--muted)]'
                    }`}
                  >
                    <span aria-hidden="true">{ok ? '✓' : '×'}</span>
                    <span>{rule.shortName.replace(' · ≤12', '')}</span>
                  </span>
                )
              })}
            </div>

            {/* Direct external availability check links (zero background requests) */}
            {checkablePlatforms.length > 0 && (
              <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[var(--hairline)] pt-2.5 text-[12px] text-[var(--muted)]">
                <span className="font-medium text-[var(--body)]">Check availability directly:</span>
                {checkablePlatforms.map((platform) => (
                  <a
                    key={platform.id}
                    href={platform.checkUrl!(inspectedHandle)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-0.5 rounded-[6px] border border-[var(--border-strong)] bg-[var(--input-bg)] px-2 py-0.5 font-semibold text-[var(--foreground)] transition-colors hover:border-[var(--accent)] hover:text-[var(--accent-strong)]"
                  >
                    {platform.shortName}
                    <span aria-hidden="true" className="text-[11px] text-[var(--muted)]">
                      ↗
                    </span>
                  </a>
                ))}
                <span className="text-[11.5px] text-[var(--muted)]">
                  (opens platform directly — zero lookups sent by RandomKeygen)
                </span>
              </div>
            )}
          </div>
        )}

        {/* Footer band: shortcut hint + inline bulk CSV export */}
        <div className="unit-foot">
          <span>
            Click any handle to copy &amp; inspect · <strong>R</strong> regenerates
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-[var(--foreground)]">Bulk CSV:</span>
            <select
              value={bulkQty}
              onChange={(e) => setBulkQty((e.currentTarget as HTMLSelectElement).value)}
              aria-label="Bulk export quantity"
              className="unit-select"
            >
              <option value="10">10</option>
              <option value="25">25</option>
              <option value="50">50</option>
              <option value="100">100</option>
            </select>
            <button
              type="button"
              onClick={handleExportCsv}
              className="btn-sm border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent-strong)] hover:border-[var(--accent)]"
            >
              ⇩ Export CSV
            </button>
          </div>
        </div>
      </section>

      {/* 3-up live stats cards */}
      <div className="stats mb-10">
        <div className="glass-lite stat">
          <small>Possible Combinations</small>
          <strong className="font-mono">~{formatCombinations(combinations)}</strong>
          <small>Public handle variety (not a secret)</small>
        </div>
        <div className="glass-lite stat">
          <small>Active Vocabulary</small>
          <strong>{vocabLabel}</strong>
          <small>Web Crypto CSPRNG · 100% local</small>
        </div>
        <div className="glass-lite stat">
          <small>Active Platform Rule</small>
          <strong>{activePlatform.name}</strong>
          <small>
            {activePlatform.minLength}–{normalizedOptions.maxLength} chars ·{' '}
            {activePlatform.allowsUppercase
              ? CASE_CHOICES.find((c) => c.value === normalizedOptions.caseStyle)?.label ?? 'mixed case'
              : 'lowercase only'}
          </small>
        </div>
      </div>

      {/* #styles: Username styles explained */}
      <section className="mb-10">
        <h2 id="styles" className="mb-1.5 text-[1.45rem] font-bold tracking-[-0.02em] text-[var(--foreground)]">
          Username styles explained
        </h2>
        <p className="mb-4 text-[0.96875rem] leading-relaxed text-[var(--body)]">
          Five distinct generation modes tailored to how you plan to use the account — click any style to switch the generator immediately.
        </p>
        <div className="grid gap-3 md:grid-cols-2">
          {STYLE_OPTIONS.map((item) => {
            const active = normalizedOptions.style === item.id
            return (
              <div
                key={item.id}
                className={`glass-lite flex flex-col justify-between rounded-[14px] p-4 transition-colors ${
                  active ? 'border-[var(--accent-border)]' : ''
                }`}
              >
                <div>
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <h3 className="text-[1rem] font-semibold text-[var(--foreground)]">{item.label}</h3>
                    <span className="tag">{item.tagline}</span>
                  </div>
                  <p className="mb-2.5 text-[0.875rem] leading-relaxed text-[var(--muted)]">
                    {item.description}
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--hairline)] pt-2.5">
                  <code className="font-mono text-[12px] text-[var(--accent-strong)]">{item.examples}</code>
                  <button
                    type="button"
                    onClick={() => handleSelectStyle(item.id, true)}
                    className="text-[12.5px] font-semibold text-[var(--link)] hover:text-[var(--link-hover)] hover:underline"
                  >
                    {active ? 'Active style' : 'Use style ↑'}
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      </section>

      {/* #platforms: Interactive Platform Username Rules matrix */}
      <section className="mb-10">
        <h2 id="platforms" className="mb-1.5 text-[1.45rem] font-bold tracking-[-0.02em] text-[var(--foreground)]">
          Platform username rules &amp; limits
        </h2>
        <p className="mb-4 text-[0.96875rem] leading-relaxed text-[var(--body)]">
          Every major platform enforces slightly different character limits and separator rules. Apply any platform below to lock the generator to its exact syntax.
        </p>
        <div className="glass decision">
          <div className="th">
            <span>Platform</span>
            <span>Allowed Length &amp; Characters</span>
            <span>Quirks &amp; Preset</span>
          </div>
          {CONCRETE_PLATFORMS.map((rule) => {
            const isActive = normalizedOptions.platform === rule.id
            return (
              <div key={rule.id}>
                <b>{rule.name}</b>
                <span>{rule.rulesSummary}</span>
                <span className="flex flex-wrap items-center justify-between gap-2">
                  <span className="warn">{rule.quirk}</span>
                  <button
                    type="button"
                    onClick={() => handleSelectPlatform(rule.id, true)}
                    className={`shrink-0 rounded-[7px] border px-2 py-0.5 text-[12px] font-semibold transition-colors ${
                      isActive
                        ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-foreground)]'
                        : 'border-[var(--border-strong)] bg-[var(--glass-subtle)] text-[var(--link)] hover:border-[var(--accent)]'
                    }`}
                  >
                    {isActive ? 'Active' : 'Apply ↑'}
                  </button>
                </span>
              </div>
            )
          })}
        </div>
      </section>

      {/* #privacy: Username Privacy & OPSEC best practices */}
      <section className="mb-10">
        <h2 id="privacy" className="mb-1.5 text-[1.45rem] font-bold tracking-[-0.02em] text-[var(--foreground)]">
          Username privacy &amp; OPSEC best practices
        </h2>
        <p className="mb-4 text-[0.96875rem] leading-relaxed text-[var(--body)]">
          Usernames are public identifiers, not secrets — yet reusing the same distinctive handle across the web is one of the fastest ways to leak your identity.
        </p>

        <div className="glass compare mb-4">
          <div>
            <strong>Why handle reuse enables instant cross-linking</strong>
            <p>
              Open-source enumeration tools can scan hundreds of websites for a single username in seconds. If your GitHub, Reddit, gaming profile, and old forum accounts all share the same handle, an attacker or data broker can stitch your real name, employer, timezone, and breach history together effortlessly.
            </p>
          </div>
          <div>
            <strong>Usernames are public — passwords protect the account</strong>
            <p>
              Never assume an obscure username keeps an account safe. Always pair each new handle with a unique password from our{' '}
              <a href="/password" className="font-semibold text-[var(--link)] hover:underline">
                Random Password Generator
              </a>{' '}
              or a memorable{' '}
              <a href="/passphrase" className="font-semibold text-[var(--link)] hover:underline">
                EFF Diceware Passphrase
              </a>
              , and enable hardware or TOTP 2FA.
            </p>
          </div>
          <div className="compare-mig">
            <b>Pro tip for private signups:</b> Switch to the{' '}
            <button
              type="button"
              onClick={() => handleSelectPlatform('email', true)}
              className="font-semibold text-[var(--link)] hover:underline"
            >
              Email Alias preset
            </button>{' '}
            to generate zero-PII handles like <code>cobalt.otter.482</code> for masked email forwarding and throwaway accounts.
          </div>
        </div>

        <div className="steps">
          {OPSEC_STEPS.map((card) => (
            <div key={card.n} className="glass-lite step">
              <div className="step-n">{card.n}</div>
              <strong>{card.title}</strong>
              <small>{card.body}</small>
            </div>
          ))}
        </div>
      </section>

      {/* #faq: Frequently asked questions */}
      <section className="mb-8">
        <h2 id="faq" className="mb-1.5 text-[1.45rem] font-bold tracking-[-0.02em] text-[var(--foreground)]">
          Frequently asked questions
        </h2>
        <p className="mb-4 text-[0.96875rem] leading-relaxed text-[var(--body)]">
          Key details on platform character limits, birth-year filtering, and privacy-first local generation.
        </p>
        <div className="glass card px-5 py-2">
          <div className="guide-faq !my-0">
            {USERNAME_FAQS.map((item, idx) => (
              <details key={item.q} open={idx === 0}>
                <summary>{item.q}</summary>
                <p>{item.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* 3-up Related cards */}
      <div className="related">
        <div className="related-grid three-up">
          {RELATED_CARDS.map((card) => (
            <a key={card.href} className="glass-lite" href={card.href}>
              <strong>{card.title}</strong>
              <small>{card.subtitle}</small>
            </a>
          ))}
        </div>
      </div>

      <Toast message={toastMessage} />
    </GeneratorLayout>
  )
}
