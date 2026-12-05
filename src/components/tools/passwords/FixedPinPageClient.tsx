import { useCallback, useEffect, useState } from 'react'
import { generators } from '@/lib/crypto'
import {
  GeneratorLayout,
  GeneratorControls,
  ControlField,
  OutputDisplay,
  BulkGenerator,
  SecurityNotice,
  Toast,
  useToast,
  useRegenerateHotkey,
} from '@/components/preact'

interface FixedPinPageClientProps {
  digits: 4 | 6
}

const COMMON_WEAK_4 = new Set([
  '0000', '1111', '2222', '3333', '4444', '5555', '6666', '7777', '8888', '9999',
  '1234', '4321', '1212', '1004', '2000', '2001', '6969', '1122', '1313', '2580',
  '0852', '1984', '1990', '2020', '2024', '2025', '2026', '0123', '9876',
])

const COMMON_WEAK_6 = new Set([
  '000000', '111111', '222222', '333333', '444444', '555555', '666666', '777777', '888888', '999999',
  '123456', '654321', '123123', '112233', '102030', '121212', '159753', '012345', '987654', '000001',
])

function isWeakPin(pin: string): boolean {
  if (pin.length === 4 && COMMON_WEAK_4.has(pin)) return true
  if (pin.length === 6 && COMMON_WEAK_6.has(pin)) return true
  // All identical digits
  if (/^(\d)\1+$/.test(pin)) return true
  // Pure ascending or descending sequential runs (e.g. 3456, 765432)
  let asc = true
  let desc = true
  for (let i = 1; i < pin.length; i++) {
    const diff = Number(pin[i]) - Number(pin[i - 1])
    if (diff !== 1) asc = false
    if (diff !== -1) desc = false
  }
  if (asc || desc) return true
  // 4-digit year range (1900-2035)
  if (pin.length === 4) {
    const n = Number(pin)
    if (n >= 1900 && n <= 2035) return true
  }
  // Repeating 2-digit or 3-digit halves (e.g. 4242, 482482)
  if (pin.length === 4 && pin.slice(0, 2) === pin.slice(2)) return true
  if (pin.length === 6 && pin.slice(0, 3) === pin.slice(3)) return true
  return false
}

export default function FixedPinPageClient({ digits }: FixedPinPageClientProps) {
  const [avoidWeak, setAvoidWeak] = useState(true)
  const [values, setValues] = useState<string[]>(() => Array.from({ length: 10 }, () => ''))
  const [toastMessage, flash] = useToast()

  const generatePin = useCallback(() => {
    for (let attempt = 0; attempt < 32; attempt++) {
      const candidate = generators.pin(digits)
      if (!avoidWeak || !isWeakPin(candidate)) return candidate
    }
    return generators.pin(digits)
  }, [digits, avoidWeak])

  const generateAll = useCallback(() => {
    setValues(Array.from({ length: 10 }, () => generatePin()))
  }, [generatePin])

  const regenerateRow = useCallback(
    (index: number) => {
      setValues((current) => {
        const next = [...current]
        next[index] = generatePin()
        return next
      })
    },
    [generatePin]
  )

  useEffect(() => {
    generateAll()
  }, [generateAll])

  const handleGenerate = useCallback(() => {
    generateAll()
    flash(`Generated new ${digits}-digit PINs`)
  }, [generateAll, digits, flash])

  useRegenerateHotkey(handleGenerate)

  const totalCombinations = Math.pow(10, digits)
  const entropyBits = Math.round(digits * Math.log2(10))

  const breadcrumbItems = [
    { name: 'Home', url: '/' },
    { name: 'Password Generators', url: '/passwords' },
    { name: 'PIN Generator', url: '/pin-generator' },
    { name: `${digits}-Digit PIN`, url: `/pin/${digits}-digit` },
  ]

  const weakExamples =
    digits === 4
      ? ['1234', '1111', '0000', '1212', '7777', '1004', '2000', '4444', '2222', '6969', '2580', '1990']
      : ['123456', '000000', '111111', '654321', '123123', '112233', '121212', '777777', '159753', '987654']

  return (
    <GeneratorLayout
      title={`${digits}-Digit PIN Generator`}
      description={
        digits === 4
          ? 'Generate cryptographically random 4-digit PIN codes for debit/ATM cards, keypads, voicemails, and device locks—filtering out sequential, repeated, and birth-year patterns locally in your browser.'
          : 'Generate cryptographically random 6-digit PINs and passcodes for iPhone/Android locks, banking apps, hardware keys, and security keypads—100× stronger than 4-digit PINs and 100% browser-local.'
      }
      breadcrumbItems={breadcrumbItems}
    >
      <GeneratorControls
        onGenerate={handleGenerate}
        generateLabel={`Generate ${digits}-digit PINs`}
        readout={{ bits: entropyBits, poolSize: 10, poolLabel: `${digits} digits (${totalCombinations.toLocaleString()} combos)` }}
      >
        <ControlField
          label="Pattern Filter"
          htmlFor="pin-weak-filter"
          type="select"
          value={avoidWeak ? 'filtered' : 'raw'}
          onChange={(v) => setAvoidWeak(v === 'filtered')}
          options={[
            { value: 'filtered', label: 'Avoid weak patterns (1234, 0000, years, repeats)' },
            { value: 'raw', label: 'Pure uniform random (all digits allowed)' },
          ]}
        />
        <p className="w-full text-14 leading-[1.6] text-[var(--muted)]">
          A {digits}-digit PIN has <strong>{totalCombinations.toLocaleString('en-US')}</strong> possible combinations (
          ~{entropyBits} bits of entropy).{' '}
          {digits === 4 ? (
            <>
              Because 4-digit PINs only rely on strict 3–5 attempt lockouts, upgrade to a{' '}
              <a href="/pin/6-digit" className="font-semibold text-[var(--accent-strong)] hover:underline">
                6-digit PIN (100× more combinations)
              </a>{' '}
              whenever your bank or phone allows it.
            </>
          ) : (
            <>
              6-digit passcodes provide <strong>100× more combinations</strong> than 4-digit PINs (1,000,000 vs.
              10,000)—the default on modern iOS and Android devices. Need 4 digits for an ATM card? Use our{' '}
              <a href="/pin/4-digit" className="font-semibold text-[var(--accent-strong)] hover:underline">
                4-digit PIN generator
              </a>.
            </>
          )}
        </p>
      </GeneratorControls>

      <OutputDisplay
        values={values}
        noun={`${digits}-digit PINs`}
        getBits={() => entropyBits}
        onRegenerate={regenerateRow}
        onRegenerateAll={handleGenerate}
      />

      <section className="mb-8">
        <BulkGenerator
          generateFn={generatePin}
          getBits={() => entropyBits}
          label={`${digits}-digit PINs`}
          defaultCount={20}
          maxCount={200}
        />
      </section>

      <section className="mb-8">
        <h2 className="mb-3 text-xl font-semibold">Most Common {digits}-Digit PINs to Never Use</h2>
        <p className="mb-4 text-sm text-[var(--muted)]">
          Studies of leaked PIN datasets show that attackers guess these patterns first. With the pattern filter enabled
          above, RandomKeygen automatically skips sequential runs, repeated digits, and obvious years:
        </p>
        <div className="flex flex-wrap gap-2">
          {weakExamples.map((pin) => (
            <span
              key={pin}
              className="rounded border border-[var(--danger-border)] bg-[var(--danger-bg)] px-3 py-1 font-mono text-sm text-[var(--danger-text)]"
            >
              {pin}
            </span>
          ))}
        </div>
      </section>

      <section className="mb-8">
        <SecurityNotice type="warning" title={`${digits}-digit PIN security guidance`}>
          <ul className="list-disc list-inside space-y-1 text-sm">
            <li>Only use numeric PINs on systems with hardware rate-limiting or lockout (ATMs, Secure Enclave, YubiKey)</li>
            <li>Never reuse your phone unlock PIN as your debit card PIN or banking app passcode</li>
            <li>Avoid birth dates (MMDD / YYYY), street numbers, and keypad straight lines (2580 / 159753)</li>
            <li>For online accounts without hardware lockout, use a full{' '}
              <a href="/password" className="font-semibold text-[var(--accent-strong)] hover:underline">16+ character password</a>{' '}
              instead of a numeric PIN
            </li>
          </ul>
        </SecurityNotice>
      </section>

      <section className="mb-8">
        <h2 className="mb-4 text-xl font-semibold">Related PIN &amp; Password Tools</h2>
        <div className="grid gap-4 md:grid-cols-3">
          <a
            href={digits === 4 ? '/pin/6-digit' : '/pin/4-digit'}
            className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-4 transition-colors hover:border-[var(--accent)]"
          >
            <h3 className="mb-1 text-15 font-semibold text-[var(--accent-strong)]">
              {digits === 4 ? '6-Digit PIN Generator →' : '4-Digit PIN Generator →'}
            </h3>
            <p className="text-13 text-[var(--muted)]">
              {digits === 4
                ? '1,000,000 combinations for iOS/Android locks & banking.'
                : '10,000 combinations for ATM cards & legacy keypads.'}
            </p>
          </a>
          <a href="/pin-generator" className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-4 transition-colors hover:border-[var(--accent)]">
            <h3 className="mb-1 text-15 font-semibold text-[var(--accent-strong)]">All PIN Lengths (4–8 Digits) →</h3>
            <p className="text-13 text-[var(--muted)]">Flexible PIN generator including 5-digit and 8-digit PUKs.</p>
          </a>
          <a href="/backup-codes" className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-4 transition-colors hover:border-[var(--accent)]">
            <h3 className="mb-1 text-15 font-semibold text-[var(--accent-strong)]">2FA Backup Codes →</h3>
            <p className="text-13 text-[var(--muted)]">Single-use recovery code sets for MFA accounts.</p>
          </a>
        </div>
      </section>

      <Toast message={toastMessage} />
    </GeneratorLayout>
  )
}
