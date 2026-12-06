import { useState, useMemo, useCallback } from 'react'
import { ALPHANUMERIC, SYMBOLS_SAFE, generateString } from '@/lib/crypto'
import { tokenizeSecret } from '@/lib/syntax-color'
import {
  analyzePasswordStrength,
  type StrengthTier,
} from '@/lib/password-analyzer'
import {
  GeneratorLayout,
  PasswordManagerNextStep,
  Toast,
  useToast,
} from '@/components/preact'

export interface StrengthFaqItem {
  q: string
  a: string
}

export const STRENGTH_FAQS: readonly StrengthFaqItem[] = [
  {
    q: 'Is it safe to type my real password into this password strength tester?',
    a: 'All analysis runs 100% locally in your browser using JavaScript — zero keystrokes, hashes, or results are ever transmitted over the network. Even better, you can test structural variations (for example, swapping letters and digits of the same length and pattern) or generate a brand-new random password instead of reusing an old one.',
  },
  {
    q: 'Why does P@ssw0rd2024! score Weak even though it has 13 characters and symbols?',
    a: 'Naive password meters only multiply length by character-set size, which falsely rates P@ssw0rd2024! around 85 bits. Real cracking rigs (Hashcat, John the Ripper) reverse common l33tspeak substitutions (@→a, 0→o, 3→e, $→s) and append 4-digit years in milliseconds. This checker penalizes real-world attacker shortcuts so you see effective entropy, not inflated math.',
  },
  {
    q: 'How many bits of effective entropy make a password truly secure?',
    a: 'Aim for at least 65–75 bits of effective entropy for everyday online accounts, 80–95 bits for primary email, banking, and cloud admin logins, and 90–128 bits for offline-encrypted vaults or disk encryption. A random 16-character password delivers ~99 bits; a 6-word EFF Diceware passphrase delivers 77.5 bits.',
  },
  {
    q: 'Why do crack times differ so dramatically between MD5, PBKDF2, and Argon2id?',
    a: 'If a website suffers a database breach, attackers try to crack the leaked password hashes offline. Legacy unsalted hashes (MD5, SHA-1, NTLM) can be tested at over 100 billion guesses per second on GPU rigs. Modern password managers and secure web apps use slow, memory-hard key derivation functions like Argon2id or PBKDF2-600k, slowing attackers down by millions of times.',
  },
  {
    q: 'What makes a password strong without being impossible to remember?',
    a: 'Use a randomly generated 5- or 6-word EFF passphrase (like correct-horse-battery-staple-glacier) for secrets you must type by hand, such as your laptop login or password manager master vault. For all other websites, let a password manager generate and auto-fill unique 16–20 character random passwords.',
  },
] as const

const COMPARISON_ROWS = [
  {
    example: 'P@ssw0rd2024!',
    type: 'Human complex (l33t + year)',
    effective: '~20 bits · cracked in < 1 sec offline',
  },
  {
    example: 'Summer!Coffee99',
    type: 'Dictionary words + digits',
    effective: '~38 bits · hours to days on GPU rig',
  },
  {
    example: '8 random chars (mixed)',
    type: 'Legacy short random',
    effective: '~49 bits · ~1 hour at 100B fast hashes/sec',
  },
  {
    example: '12 random chars (mixed)',
    type: 'Modern baseline random',
    effective: '~74 bits · centuries+ offline (Argon2id/PBKDF2)',
  },
  {
    example: '5-word EFF passphrase',
    type: 'Random Diceware words',
    effective: '64.6 bits · easy to memorize & type',
  },
  {
    example: '16 random chars (mixed)',
    type: 'Password manager default',
    effective: '~99 bits · billions of years offline',
  },
] as const

const RELATED_CARDS = [
  {
    href: '/password',
    title: 'Random Password Generator →',
    subtitle: 'Generate 16–32 char CSPRNG passwords instantly',
  },
  {
    href: '/passphrase',
    title: 'EFF Passphrase Generator →',
    subtitle: 'Official 7,776-word Diceware passphrases',
  },
  {
    href: '/password-crack-time-calculator',
    title: 'KDF Crack Time Calculator →',
    subtitle: 'Deep-dive Argon2id, PBKDF2, bcrypt & 2SKD math',
  },
] as const

function tierAccent(tier: StrengthTier): { fg: string; bar: string; badgeBg: string; badgeBorder: string } {
  switch (tier) {
    case 'Overkill':
    case 'Strong':
      return {
        fg: 'var(--accent-strong)',
        bar: 'var(--accent)',
        badgeBg: 'var(--ok-bg)',
        badgeBorder: 'var(--ok-border)',
      }
    case 'Good':
      return {
        fg: 'var(--ok-text)',
        bar: '#34d399',
        badgeBg: 'var(--ok-bg)',
        badgeBorder: 'var(--ok-border)',
      }
    case 'Fair':
      return {
        fg: 'var(--warn-text)',
        bar: 'var(--warn-bar)',
        badgeBg: 'var(--warn-bg)',
        badgeBorder: 'var(--warn-border)',
      }
    case 'Weak':
    case 'Very Weak':
    default:
      return {
        fg: 'var(--danger-text)',
        bar: 'var(--destructive)',
        badgeBg: 'var(--danger-bg)',
        badgeBorder: 'var(--danger-border)',
      }
  }
}

function estimateColor(tier: 'danger' | 'warn' | 'ok' | 'best'): string {
  switch (tier) {
    case 'best':
      return 'var(--accent-strong)'
    case 'ok':
      return 'var(--ok-text)'
    case 'warn':
      return 'var(--warn-text)'
    case 'danger':
    default:
      return 'var(--danger-text)'
  }
}

export interface PasswordStrengthPageClientProps {
  breadcrumbItems: Array<{ name: string; url: string }>
  schema?: Record<string, unknown>[]
}

export default function PasswordStrengthPageClient({
  breadcrumbItems,
  schema,
}: PasswordStrengthPageClientProps) {
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(true)
  const [toastMessage, flash] = useToast()

  const report = useMemo(() => analyzePasswordStrength(password), [password])
  const style = tierAccent(report.tier)
  const tokens = useMemo(() => (password ? tokenizeSecret(password) : []), [password])

  const handleGenerateStrong = useCallback(() => {
    const fresh = generateString(16, ALPHANUMERIC + SYMBOLS_SAFE)
    setPassword(fresh)
    setShowPassword(true)
    flash('Generated a 16-character random password to test')
  }, [flash])

  const handleCopyCurrent = useCallback(async () => {
    if (!password) return
    try {
      await navigator.clipboard.writeText(password)
      flash('Copied password to clipboard')
    } catch (err) {
      console.error('Failed to copy:', err)
    }
  }, [password, flash])

  return (
    <GeneratorLayout
      title="Password Strength Tester & Checker"
      description="Test how secure your password really is. Detects l33tspeak, common words, keyboard walks, and years — then estimates crack times across fast hashes, PBKDF2, and Argon2id entirely in your browser."
      breadcrumbItems={breadcrumbItems}
      schema={schema}
      storageCallout={
        <PasswordManagerNextStep
          title="Strength is only half the job."
          description="Even a 100-bit password fails if reused across sites. Store a unique generated credential for every account in a zero-knowledge password manager."
        />
      }
    >
      {/* Primary frosted-glass .unit tester */}
      <section className="glass card unit">
        <div className="unit-head">
          <h2>Test password strength</h2>
          <span className="spacer" aria-hidden="true" />
          <div className="flex flex-wrap items-center gap-2">
            {password && (
              <button type="button" onClick={handleCopyCurrent} className="btn-sm">
                Copy
              </button>
            )}
            <button type="button" onClick={handleGenerateStrong} className="btn-dark">
              ↻ Try strong 16-char
            </button>
          </div>
        </div>

        {/* Input + sample presets */}
        <div className="unit-controls space-y-3">
          <div>
            <label htmlFor="strength-input" className="sr-only">
              Enter a password to test its strength
            </label>
            <div className="relative flex items-center">
              <input
                id="strength-input"
                type={(showPassword ? 'text' : 'password') as 'text'}
                value={password}
                onInput={(e) => setPassword((e.currentTarget as HTMLInputElement).value)}
                placeholder="Type or paste a password to test locally..."
                autocomplete="off"
                spellcheck={false}
                className="w-full rounded-[10px] border border-[var(--border-strong)] bg-[var(--input-bg)] px-3.5 py-3 pr-28 font-mono text-[15.5px] text-[var(--foreground)] placeholder:font-sans placeholder:text-[var(--muted)] focus:border-[var(--accent)] focus:outline-none secret-val"
              />
              <div className="absolute right-2 flex items-center gap-1">
                {password && (
                  <button
                    type="button"
                    onClick={() => setPassword('')}
                    aria-label="Clear password"
                    className="rounded-[7px] px-2 py-1 text-[12.5px] font-semibold text-[var(--muted)] hover:bg-[var(--tint-neutral)] hover:text-[var(--foreground)]"
                  >
                    Clear
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="rounded-[7px] px-2 py-1 text-[12.5px] font-semibold text-[var(--muted)] hover:bg-[var(--tint-neutral)] hover:text-[var(--accent-strong)]"
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </div>
            </div>
          </div>

          {/* Quick sample buttons */}
          <div className="flex flex-wrap items-center gap-1.5 text-[12px]">
            <span className="font-semibold text-[var(--muted)]">Try example:</span>
            <button
              type="button"
              onClick={() => {
                setPassword('P@ssw0rd2024!')
                setShowPassword(true)
              }}
              className="rounded-[7px] border border-[var(--border-strong)] bg-[var(--glass-subtle)] px-2.5 py-1 font-mono text-[12px] text-[var(--body)] transition-colors hover:border-[var(--accent)] hover:text-[var(--foreground)]"
            >
              P@ssw0rd2024!
            </button>
            <button
              type="button"
              onClick={() => {
                setPassword('qwerty123456!')
                setShowPassword(true)
              }}
              className="rounded-[7px] border border-[var(--border-strong)] bg-[var(--glass-subtle)] px-2.5 py-1 font-mono text-[12px] text-[var(--body)] transition-colors hover:border-[var(--accent)] hover:text-[var(--foreground)]"
            >
              qwerty123456!
            </button>
            <button
              type="button"
              onClick={() => {
                setPassword('amber-glacier-velvet-falcon-orbit')
                setShowPassword(true)
              }}
              className="rounded-[7px] border border-[var(--border-strong)] bg-[var(--glass-subtle)] px-2.5 py-1 font-mono text-[12px] text-[var(--body)] transition-colors hover:border-[var(--accent)] hover:text-[var(--foreground)]"
            >
              5-word passphrase
            </button>
          </div>
        </div>

        {/* Live Meter & Syntax Highlight Preview */}
        {password ? (
          <div className="space-y-4 px-5 py-4">
            {/* Score headline + 8-segment meter */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span
                  className="inline-flex items-center rounded-full border px-3 py-0.5 text-[13px] font-bold"
                  style={{
                    color: style.fg,
                    background: style.badgeBg,
                    borderColor: style.badgeBorder,
                  }}
                >
                  {report.tier}
                </span>
                <span className="font-mono text-[14px] font-semibold text-[var(--foreground)]">
                  ~{report.effectiveBits} effective bits
                </span>
                {report.rawBits > report.effectiveBits + 8 && (
                  <span className="text-[12.5px] text-[var(--warn-text)]">
                    (naive pool math: {report.rawBits} bits — penalized for patterns)
                  </span>
                )}
              </div>
              <span className="font-mono text-[12.5px] text-[var(--muted)]">
                {report.length} chars · pool {report.charsetSize}
              </span>
            </div>

            <div>
              <div className="meter" aria-hidden="true">
                {[0, 1, 2, 3, 4, 5, 6, 7].map((seg) => (
                  <i
                    key={seg}
                    style={
                      seg < report.meterSegments
                        ? { background: style.bar }
                        : undefined
                    }
                  />
                ))}
              </div>
              <div className="meter-scale" aria-hidden="true">
                <span>0</span>
                <span>weak 35</span>
                <span>fair 55</span>
                <span>good 70</span>
                <span>strong 90+</span>
              </div>
            </div>

            {/* Syntax-colored character visualization */}
            {showPassword && (
              <div className="rounded-[10px] border border-[var(--hairline)] bg-[var(--glass-subtle)] px-3.5 py-2.5">
                <div className="mb-1 text-[11px] font-bold uppercase tracking-[0.06em] text-[var(--muted)]">
                  Character Breakdown
                </div>
                <code className="block overflow-x-auto whitespace-nowrap font-mono text-[15px] text-[var(--foreground)] secret-val">
                  {tokens.map((t, i) =>
                    t.kind === 'text' ? (
                      t.text
                    ) : (
                      <span key={i} className={t.kind === 'digit' ? 'syn-d' : 'syn-s'}>
                        {t.text}
                      </span>
                    ),
                  )}
                </code>
                <div className="mt-2 flex flex-wrap gap-3 font-mono text-[11.5px] text-[var(--muted)]">
                  <span>lower: {report.counts.lowercase}</span>
                  <span>upper: {report.counts.uppercase}</span>
                  <span className="syn-d">digits: {report.counts.digits}</span>
                  <span className="syn-s">symbols: {report.counts.symbols + report.counts.spaces}</span>
                </div>
              </div>
            )}

            {/* Detected Patterns / Warnings */}
            {report.patterns.length > 0 && (
              <div className="space-y-2">
                <div className="text-[11.5px] font-bold uppercase tracking-[0.06em] text-[var(--muted)]">
                  Detected Patterns
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  {report.patterns.map((p, idx) => {
                    const colors =
                      p.severity === 'danger'
                        ? { bg: 'var(--danger-bg)', border: 'var(--danger-border)', fg: 'var(--danger-text)' }
                        : p.severity === 'warn'
                          ? { bg: 'var(--warn-bg)', border: 'var(--warn-border)', fg: 'var(--warn-text)' }
                          : { bg: 'var(--ok-bg)', border: 'var(--ok-border)', fg: 'var(--ok-text)' }
                    return (
                      <div
                        key={idx}
                        className="rounded-[10px] border px-3 py-2.5 text-[12.5px]"
                        style={{ background: colors.bg, borderColor: colors.border }}
                      >
                        <div className="font-semibold" style={{ color: colors.fg }}>
                          {p.label}
                        </div>
                        <p className="mt-0.5 text-[12px] leading-snug text-[var(--body)]">{p.detail}</p>
                      </div>
                    )
                  })}
                </div>
              </div>
            )}

            {/* 4-tier KDF Crack-Time Matrix */}
            <div>
              <div className="mb-2 text-[11.5px] font-bold uppercase tracking-[0.06em] text-[var(--muted)]">
                Estimated Time to Crack (Average 50% Search)
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                {report.crackEstimates.map((est) => (
                  <div
                    key={est.id}
                    className="rounded-[10px] border border-[var(--hairline)] bg-[var(--glass-subtle)] px-3.5 py-2.5"
                  >
                    <div className="text-[12px] font-semibold text-[var(--foreground)]">{est.name}</div>
                    <div
                      className="mt-0.5 font-mono text-[14.5px] font-bold"
                      style={{ color: estimateColor(est.tier) }}
                    >
                      {est.timeLabel}
                    </div>
                    <div className="text-[11.5px] text-[var(--muted)]">{est.rateLabel}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Security Checklist + Recommendations */}
            <div className="grid gap-4 border-t border-[var(--hairline)] pt-3.5 md:grid-cols-2">
              <div>
                <div className="mb-2 text-[11.5px] font-bold uppercase tracking-[0.06em] text-[var(--muted)]">
                  Security Checklist
                </div>
                <ul className="space-y-1.5 text-[13px]">
                  {report.checks.map((chk) => (
                    <li key={chk.label} className="flex items-center gap-2">
                      <span
                        aria-hidden="true"
                        className="font-bold"
                        style={{ color: chk.passed ? 'var(--ok-text)' : 'var(--danger-text)' }}
                      >
                        {chk.passed ? '✓' : '×'}
                      </span>
                      <span className={chk.passed ? 'text-[var(--foreground)]' : 'text-[var(--muted)]'}>
                        {chk.label}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <div className="mb-2 text-[11.5px] font-bold uppercase tracking-[0.06em] text-[var(--muted)]">
                  Recommendations
                </div>
                <ul className="space-y-1.5 text-[13px] leading-snug text-[var(--body)]">
                  {report.recommendations.map((rec, idx) => (
                    <li key={idx}>• {rec}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        ) : (
          <div className="px-5 py-6 text-center text-[13.5px] text-[var(--muted)]">
            Enter any password above — or click an example like{' '}
            <button
              type="button"
              onClick={() => {
                setPassword('P@ssw0rd2024!')
                setShowPassword(true)
              }}
              className="font-mono font-semibold text-[var(--link)] hover:underline"
            >
              P@ssw0rd2024!
            </button>{' '}
            to see how pattern-aware entropy differs from naive length meters.
          </div>
        )}

        <div className="unit-foot">
          <span>100% client-side analysis — zero keystrokes leave your device</span>
          <a href="/password" className="font-semibold text-[var(--link)] hover:underline">
            Need a stronger password? Generate one →
          </a>
        </div>
      </section>

      {/* 3-up live stats cards */}
      <div className="stats mb-10">
        <div className="glass-lite stat">
          <small>Effective Entropy</small>
          <strong className="font-mono">{password ? `${report.effectiveBits} bits` : '—'}</strong>
          <small>Pattern-adjusted real guessing effort</small>
        </div>
        <div className="glass-lite stat">
          <small>Raw Pool Entropy</small>
          <strong className="font-mono">{password ? `${report.rawBits} bits` : '—'}</strong>
          <small>If every character were CSPRNG random</small>
        </div>
        <div className="glass-lite stat">
          <small>Argon2id Vault Estimate</small>
          <strong>{report.crackEstimates[3]?.timeLabel ?? '—'}</strong>
          <small>Modern memory-hard vault hashing</small>
        </div>
      </div>

      {/* #comparison: Human passwords vs Random vs Passphrases */}
      <section className="mb-10">
        <h2 id="comparison" className="mb-1.5 text-[1.45rem] font-bold tracking-[-0.02em] text-[var(--foreground)]">
          Human patterns vs. random passwords &amp; passphrases
        </h2>
        <p className="mb-4 text-[0.96875rem] leading-relaxed text-[var(--body)]">
          Why predictable complexity fails offline attacks — and why length combined with true randomness always wins.
        </p>
        <div className="glass decision">
          <div className="th">
            <span>Example</span>
            <span>Structure</span>
            <span>Real-World Strength</span>
          </div>
          {COMPARISON_ROWS.map((row) => (
            <div key={row.example}>
              <b className="font-mono text-[13px]">{row.example}</b>
              <span>{row.type}</span>
              <span>{row.effective}</span>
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
          How our local password checker scores l33tspeak, entropy, and KDF cracking resistance.
        </p>
        <div className="glass card px-5 py-2">
          <div className="guide-faq !my-0">
            {STRENGTH_FAQS.map((item, idx) => (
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
