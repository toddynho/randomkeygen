import { type ReactNode, useState, useEffect, useCallback } from 'react'
import {
  calculateEntropy,
  generateString,
  LOWERCASE,
  UPPERCASE,
  DIGITS,
  SYMBOLS_SAFE,
} from '../../../lib/crypto'
import {
  GeneratorLayout,
  GeneratorControls,
  OutputDisplay,
  CheckboxField,
  RangeField,
  Toast,
  useToast,
  useRegenerateHotkey,
  SecurityNotice,
  PasswordManagerNextStep,
} from '../index'
import type { HowToStep } from '../index'

export type CharsetOption = 'lowercase' | 'uppercase' | 'numbers' | 'symbols'

const CHARSET_META: Record<CharsetOption, { label: string; chars: string }> = {
  lowercase: { label: 'Lowercase (a-z)', chars: LOWERCASE },
  uppercase: { label: 'Uppercase (A-Z)', chars: UPPERCASE },
  numbers: { label: 'Numbers (0-9)', chars: DIGITS },
  symbols: { label: 'Symbols (!@#$%^&*)', chars: SYMBOLS_SAFE },
}

const DEFAULT_CHARSET_OPTIONS: CharsetOption[] = ['lowercase', 'uppercase', 'numbers', 'symbols']

const RESULT_COUNT = 6

export interface LengthFaqItem {
  q: string
  a: string
}

export interface LengthUseCase {
  n: string
  title: string
  body: string
}

export interface LengthKdfRow {
  charset: string
  bits: string
  crackNote: string
}

export interface PasswordLengthClientProps {
  title: string
  description: string
  breadcrumbItems: Array<{ name: string; url: string }>
  schema?: Record<string, unknown>[]
  /** Fixed password length (the /password/N-character pages). Takes precedence over lengthRange. */
  fixedLength?: number
  /** Adjustable length slider (charset-restricted pages). */
  lengthRange?: { min: number; max: number; initial: number }
  /** Quick-select length buttons (e.g. common PIN lengths on numbers-only). */
  quickLengths?: number[]
  /** Character-type toggles to offer. Ignored when lockedCharset is set. Defaults to all four. */
  charsetOptions?: CharsetOption[]
  /** Fully locked character pool (e.g. numbers-only), hides all charset toggles. */
  lockedCharset?: { chars: string; poolLabel: string }
  /** Show the "Exclude ambiguous (0O1lI)" toggle. */
  showExcludeAmbiguous?: boolean
  /** Plural noun for the results card, e.g. "passwords" or "codes". */
  noun?: string
  csvFilename?: string
  /** Optional SSR-safe initial values to prevent CLS on first paint. */
  initialValues?: string[]
  /** Optional charset/entropy breakdown rows rendered in a .glass.decision table. */
  kdfRows?: LengthKdfRow[]
  kdfHeading?: string
  kdfSubheading?: string
  /** Optional use-case cards rendered in a .steps grid. */
  useCases?: LengthUseCase[]
  useCasesHeading?: string
  /** Optional FAQ items rendered in a .guide-faq accordion (paired with FAQPage schema). */
  faqs?: LengthFaqItem[]
  howToSteps?: HowToStep[]
  howToHeading?: string
  storageCallout?: ReactNode
  /** Page-specific explainer/SEO sections, rendered below the generator. */
  children?: ReactNode
}

export default function PasswordLengthClient({
  title,
  description,
  breadcrumbItems,
  schema,
  fixedLength,
  lengthRange,
  quickLengths,
  charsetOptions = DEFAULT_CHARSET_OPTIONS,
  lockedCharset,
  showExcludeAmbiguous = false,
  noun = 'passwords',
  csvFilename,
  initialValues,
  kdfRows,
  kdfHeading,
  kdfSubheading,
  useCases,
  useCasesHeading,
  faqs,
  howToSteps,
  howToHeading,
  storageCallout,
  children,
}: PasswordLengthClientProps) {
  const [length, setLength] = useState(fixedLength ?? lengthRange?.initial ?? 16)
  const [selected, setSelected] = useState<Record<CharsetOption, boolean>>({
    lowercase: charsetOptions.includes('lowercase'),
    uppercase: charsetOptions.includes('uppercase'),
    numbers: charsetOptions.includes('numbers'),
    symbols: charsetOptions.includes('symbols'),
  })
  const [excludeAmbiguous, setExcludeAmbiguous] = useState(false)
  const [values, setValues] = useState<string[]>(() =>
    initialValues && initialValues.length > 0
      ? initialValues
      : Array.from({ length: RESULT_COUNT }, () => ''),
  )
  const [setError, setSetError] = useState(false)
  const [toastMessage, flash] = useToast()

  const getCharset = useCallback(() => {
    if (lockedCharset) return lockedCharset.chars
    let charset = ''
    for (const option of charsetOptions) {
      if (selected[option]) charset += CHARSET_META[option].chars
    }
    if (excludeAmbiguous) {
      charset = charset.replace(/[0O1lI]/g, '')
    }
    return charset
  }, [lockedCharset, charsetOptions, selected, excludeAmbiguous])

  const generatePassword = useCallback((): string | null => {
    const pool = getCharset()
    if (!pool) return null
    return generateString(length, pool)
  }, [length, getCharset])

  const generateAll = useCallback((): boolean => {
    const newValues: string[] = []
    for (let i = 0; i < RESULT_COUNT; i++) {
      const value = generatePassword()
      if (value === null) {
        setSetError(true)
        return false
      }
      newValues.push(value)
    }
    setValues(newValues)
    setSetError(false)
    return true
  }, [generatePassword])

  const regenerateValue = useCallback((index: number) => {
    const newPassword = generatePassword()
    if (newPassword === null) {
      setSetError(true)
      return
    }
    setSetError(false)
    setValues((current) => {
      const next = [...current]
      next[index] = newPassword
      return next
    })
  }, [generatePassword])

  useEffect(() => {
    generateAll()
  }, [generateAll])

  const handleGenerate = useCallback(() => {
    if (generateAll()) flash(`Generated new ${noun}`)
  }, [generateAll, flash, noun])

  const handleRegenerateAll = useCallback(() => {
    if (generateAll()) flash('Regenerated all')
  }, [generateAll, flash])

  useRegenerateHotkey(handleRegenerateAll)

  const charset = getCharset()
  const entropyBits = charset ? calculateEntropy(length, charset.length) : 0
  const getBits = useCallback(
    (value: string) => (charset ? calculateEntropy(value.length || length, charset.length) : 0),
    [charset, length],
  )

  const toggle = (option: CharsetOption) => (checked: boolean) =>
    setSelected((current) => ({ ...current, [option]: checked }))

  const hasLengthControls = !fixedLength && (lengthRange || quickLengths)

  return (
    <GeneratorLayout
      title={title}
      description={description}
      breadcrumbItems={breadcrumbItems}
      schema={schema}
      howToSteps={howToSteps}
      howToHeading={howToHeading}
      storageCallout={storageCallout ?? <PasswordManagerNextStep />}
    >
      <GeneratorControls
        onGenerate={handleGenerate}
        generateLabel={`Generate ${noun}`}
        readout={{
          bits: entropyBits,
          poolSize: charset.length,
          poolLabel: lockedCharset?.poolLabel,
        }}
        error={setError ? 'Select at least one character type to generate passwords.' : null}
      >
        <div className="grid w-full grid-cols-1 gap-6 lg:grid-cols-3">
          {fixedLength ? (
            <div>
              <label className="form-label">Length</label>
              <p className="text-sm text-[var(--muted)]">
                Fixed at <strong className="text-[var(--foreground)]">{fixedLength} characters</strong>
              </p>
            </div>
          ) : (
            hasLengthControls && (
              <div className="space-y-3">
                {lengthRange && (
                  <RangeField
                    label="Length"
                    value={length}
                    onChange={setLength}
                    min={lengthRange.min}
                    max={lengthRange.max}
                  />
                )}
                {quickLengths && quickLengths.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2">
                    {quickLengths.map((l) => (
                      <button
                        key={l}
                        onClick={() => setLength(l)}
                        aria-pressed={length === l}
                        className={`min-h-9 rounded-[9px] border px-3 text-14 font-semibold transition-colors ${
                          length === l
                            ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-foreground)]'
                            : 'border-[var(--border-strong)] bg-[var(--surface)] text-[var(--foreground)] hover:border-[var(--accent)]'
                        }`}
                      >
                        {l}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )
          )}
          {!lockedCharset && (
            <div className="space-y-2">
              <label className="form-label">Character Types</label>
              <div className="space-y-2">
                {charsetOptions.map((option) => (
                  <CheckboxField
                    key={option}
                    label={CHARSET_META[option].label}
                    checked={selected[option]}
                    onChange={toggle(option)}
                  />
                ))}
                {showExcludeAmbiguous && (
                  <CheckboxField
                    label="Exclude ambiguous (0O1lI)"
                    checked={excludeAmbiguous}
                    onChange={setExcludeAmbiguous}
                  />
                )}
              </div>
            </div>
          )}
        </div>
      </GeneratorControls>

      <OutputDisplay
        values={values}
        noun={noun}
        getBits={getBits}
        onRegenerate={regenerateValue}
        onRegenerateAll={handleRegenerateAll}
        bulkCsv={{
          generate: () => generatePassword() ?? '',
          filename: csvFilename ?? `${noun}.csv`,
          onExport: (count) => flash(`Exported ${count} ${noun} — handle with care`),
        }}
      />

      {fixedLength !== undefined && (
        <section className="mb-8">
          <h2 className="mb-4 text-lg font-semibold">Other Password Lengths</h2>
          <div className="flex flex-wrap gap-2">
            {[8, 12, 15, 16, 20, 24, 32].filter((l) => l !== fixedLength).map((l) => (
              <a
                key={l}
                href={`/password/${l}-character`}
                className="rounded-lg border border-[var(--border)] bg-[var(--glass-subtle)] px-4 py-2 text-sm font-medium transition-colors hover:border-[var(--accent)] hover:text-[var(--accent-strong)]"
              >
                {l} characters
              </a>
            ))}
            <a
              href="/password"
              className="rounded-lg border border-[var(--accent-border)] bg-[var(--accent-soft)] px-4 py-2 text-sm font-semibold text-[var(--accent-strong)] transition-colors hover:border-[var(--accent)]"
            >
              Custom length (6–128) →
            </a>
          </div>
        </section>
      )}

      {kdfRows && kdfRows.length > 0 && (
        <section className="mb-8">
          <h2 className="mb-1.5 text-[1.35rem] font-bold tracking-[-0.02em] text-[var(--foreground)]">
            {kdfHeading ?? `${fixedLength ?? length}-character password entropy & crack time`}
          </h2>
          {kdfSubheading && (
            <p className="mb-4 text-[0.95rem] leading-relaxed text-[var(--body)]">{kdfSubheading}</p>
          )}
          <div className="glass decision">
            <div className="th">
              <span>Character Set</span>
              <span>Entropy &amp; Pool</span>
              <span>Offline Cracking Resistance</span>
            </div>
            {kdfRows.map((row) => (
              <div key={row.charset}>
                <b>{row.charset}</b>
                <span>{row.bits}</span>
                <span>{row.crackNote}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {useCases && useCases.length > 0 && (
        <section className="mb-8">
          <h2 className="mb-4 text-[1.35rem] font-bold tracking-[-0.02em] text-[var(--foreground)]">
            {useCasesHeading ?? `When to use a ${fixedLength ?? length}-character password`}
          </h2>
          <div className="steps">
            {useCases.map((card) => (
              <div key={card.n} className="glass-lite step">
                <div className="step-n">{card.n}</div>
                <strong>{card.title}</strong>
                <small>{card.body}</small>
              </div>
            ))}
          </div>
        </section>
      )}

      {faqs && faqs.length > 0 && (
        <section className="mb-8">
          <h2 className="mb-4 text-[1.35rem] font-bold tracking-[-0.02em] text-[var(--foreground)]">
            Frequently asked questions
          </h2>
          <div className="glass card px-5 py-2">
            <div className="guide-faq !my-0">
              {faqs.map((item, idx) => (
                <details key={item.q} open={idx === 0}>
                  <summary>{item.q}</summary>
                  <p>{item.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>
      )}

      {fixedLength !== undefined && fixedLength <= 10 && (
        <SecurityNotice type="warning" title="Consider longer passwords">
          <p>
            An {fixedLength}-character password provides {entropyBits} bits of entropy.
            For high-security accounts, consider using at least 16 characters
            or a <a href="/passphrase" className="text-[var(--accent)] hover:underline">passphrase</a>.
          </p>
        </SecurityNotice>
      )}

      {children}

      <Toast message={toastMessage} />
    </GeneratorLayout>
  )
}
