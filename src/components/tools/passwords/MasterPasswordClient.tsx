import { useState, useEffect, useCallback } from 'react'
import { generators, calculateEntropy, calculatePassphraseEntropy, EFF_WORDLIST, ALL_CHARS } from '@/lib/crypto'
import {
  GeneratorLayout,
  GeneratorControls,
  OutputDisplay,
  RangeField,
  Toast,
  useToast,
  useRegenerateHotkey,
  SecurityNotice,
  PasswordManagerNextStep,
} from '@/components/preact'

type PasswordType = 'random' | 'passphrase'

const breadcrumbItems = [
  { name: 'Home', url: '/' },
  { name: 'Password Generators', url: '/passwords' },
  { name: 'Master Password Generator', url: '/master-password' },
]

export default function MasterPasswordClient() {
  const [type, setType] = useState<PasswordType>('passphrase')
  const [randomLength, setRandomLength] = useState(24)
  const [wordCount, setWordCount] = useState(5)
  const [values, setValues] = useState<string[]>(() => Array.from({ length: 4 }, () => ''))
  const [toastMessage, flash] = useToast()

  const generatePassword = useCallback(() => {
    if (type === 'passphrase') {
      return generators.passphrase(wordCount, '-')
    }
    return generators.password(randomLength, true)
  }, [type, randomLength, wordCount])

  const generateAll = useCallback(() => {
    setValues(Array.from({ length: 4 }, () => generatePassword()))
  }, [generatePassword])

  useEffect(() => {
    generateAll()
  }, [generateAll])

  const handleGenerate = useCallback(() => {
    generateAll()
    flash('Generated new master passwords')
  }, [generateAll, flash])

  useRegenerateHotkey(handleGenerate)

  // Entropy from the actual pool: EFF wordlist for passphrases, full charset for random
  const entropy = type === 'passphrase'
    ? Math.floor(calculatePassphraseEntropy(wordCount))
    : calculateEntropy(randomLength, ALL_CHARS.length)

  const readout = type === 'passphrase'
    ? { bits: entropy, poolSize: EFF_WORDLIST.length, poolLabel: `${EFF_WORDLIST.length}-word pool` }
    : { bits: entropy, poolSize: ALL_CHARS.length }

  const typeButton = (value: PasswordType, label: string) => (
    <button
      onClick={() => setType(value)}
      aria-pressed={type === value}
      className={`min-h-11 flex-1 rounded-[10px] border px-3 text-14 font-semibold transition-colors ${
        type === value
          ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-foreground)]'
          : 'border-[var(--border-strong)] bg-[var(--surface)] text-[var(--foreground)] hover:border-[var(--accent)]'
      }`}
    >
      {label}
    </button>
  )

  return (
    <GeneratorLayout
      title="Master Password Generator"
      description="Generate an ultra-secure master password for your password manager. This is the most important password you'll ever create - make it strong."
      breadcrumbItems={breadcrumbItems}
      storageCallout={
        <PasswordManagerNextStep
          title="Your vault password and recovery plan belong together."
          description="Before adopting one of these values, compare how managers protect the vault, approve new devices, and recover access if you lose every trusted device."
        />
      }
    >
      <GeneratorControls
        onGenerate={handleGenerate}
        generateLabel="Generate master passwords"
        readout={readout}
      >
        <div className="grid w-full grid-cols-1 gap-6 md:grid-cols-2">
          <div>
            <label className="form-label">Type</label>
            <div className="flex flex-wrap gap-2">
              {typeButton('passphrase', 'Passphrase (Recommended)')}
              {typeButton('random', 'Random')}
            </div>
          </div>

          <div>
            {type === 'passphrase' ? (
              <>
                <label className="form-label">Words</label>
                <div className="flex flex-wrap gap-2">
                  {[4, 5, 6, 7].map((w) => (
                    <button
                      key={w}
                      onClick={() => setWordCount(w)}
                      aria-pressed={wordCount === w}
                      className={`min-h-11 rounded-[10px] border px-4 text-14 font-semibold transition-colors ${
                        wordCount === w
                          ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-foreground)]'
                          : 'border-[var(--border-strong)] bg-[var(--surface)] text-[var(--foreground)] hover:border-[var(--accent)]'
                      }`}
                    >
                      {w} words
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <RangeField label="Length" value={randomLength} onChange={setRandomLength} min={20} max={40} />
            )}
          </div>
        </div>
      </GeneratorControls>

      <OutputDisplay
        values={values}
        noun="passwords"
        getBits={() => entropy}
        onRegenerate={(index) => {
          setValues((current) => {
            const next = [...current]
            next[index] = generatePassword()
            return next
          })
        }}
        onRegenerateAll={handleGenerate}
      />

      <SecurityNotice type="warning" title="Master password security is critical">
        <ul className="list-disc list-inside space-y-1 text-sm">
          <li><strong>Memorize it</strong> - Don&apos;t write it down anywhere digitally</li>
          <li><strong>Never reuse</strong> - Use it only for your password manager</li>
          <li><strong>Enable 2FA</strong> - Add another layer of protection</li>
          <li>
            <strong>Write it down securely</strong> - Store a physical backup in a safe place using our{' '}
            <a href="/guides/password-manager-emergency-kit" className="font-semibold text-[var(--accent-strong)] hover:underline">
              vault emergency kit guide
            </a>
          </li>
          <li><strong>Test your memory</strong> - Practice typing it before relying on it</li>
        </ul>
      </SecurityNotice>

      <section className="mt-8 border-t border-[var(--border)] pt-8">
        <h2 className="text-lg font-semibold mb-4">Why passphrases are recommended</h2>
        <p className="text-[var(--muted)] mb-4">
          A 5-word passphrase like <code className="text-[var(--accent-strong)]">correct-horse-battery-staple</code> is
          easier to remember than a random string but can have comparable entropy. The key is using
          truly random words from a verified list — not a phrase you invent yourself.
        </p>
        <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm font-semibold">
          <a href="/passphrase" className="text-[var(--accent-strong)] hover:underline">
            Passphrase generator →
          </a>
          <a href="/diceware-password-generator" className="text-[var(--accent-strong)] hover:underline">
            Official EFF Diceware generator →
          </a>
          <a href="/password-crack-time-calculator" className="text-[var(--accent-strong)] hover:underline">
            Model KDF vault crack time →
          </a>
        </div>
      </section>

      <section className="mt-8 border-t border-[var(--border)] pt-8">
        <h2 className="text-lg font-semibold mb-3">Password manager architecture &amp; recovery</h2>
        <p className="text-sm text-[var(--muted)] mb-4">
          How your master password protects your vault depends on key derivation (Argon2id vs PBKDF2 vs 2SKD) and your recovery plan.
        </p>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <a
            href="/guides/1password-vs-bitwarden"
            className="glass-lite block rounded-[14px] p-4 transition-[transform,background-color,border-color] duration-150 hover:-translate-y-px hover:border-[var(--accent-border)] hover:bg-[var(--glass-hover)]"
          >
            <strong className="block text-[15px] font-semibold text-[var(--foreground)]">
              1Password vs Bitwarden →
            </strong>
            <small className="mt-1 block text-[13px] text-[var(--muted)]">
              Secret Key + 2SKD vs Argon2id, CLI, self-hosting &amp; pricing compared.
            </small>
          </a>
          <a
            href="/guides/password-manager-cryptography"
            className="glass-lite block rounded-[14px] p-4 transition-[transform,background-color,border-color] duration-150 hover:-translate-y-px hover:border-[var(--accent-border)] hover:bg-[var(--glass-hover)]"
          >
            <strong className="block text-[15px] font-semibold text-[var(--foreground)]">
              Password Manager Cryptography →
            </strong>
            <small className="mt-1 block text-[13px] text-[var(--muted)]">
              Argon2id vs PBKDF2, AEAD vault ciphers, SRP auth &amp; key hierarchies.
            </small>
          </a>
          <a
            href="/guides/password-manager-emergency-kit"
            className="glass-lite block rounded-[14px] p-4 transition-[transform,background-color,border-color] duration-150 hover:-translate-y-px hover:border-[var(--accent-border)] hover:bg-[var(--glass-hover)]"
          >
            <strong className="block text-[15px] font-semibold text-[var(--foreground)]">
              Vault Emergency Kit &amp; Recovery →
            </strong>
            <small className="mt-1 block text-[13px] text-[var(--muted)]">
              Prevent permanent zero-knowledge lockout with printable recovery sheets.
            </small>
          </a>
          <a
            href="/password-crack-time-calculator"
            className="glass-lite block rounded-[14px] p-4 transition-[transform,background-color,border-color] duration-150 hover:-translate-y-px hover:border-[var(--accent-border)] hover:bg-[var(--glass-hover)]"
          >
            <strong className="block text-[15px] font-semibold text-[var(--foreground)]">
              KDF Crack Time Calculator →
            </strong>
            <small className="mt-1 block text-[13px] text-[var(--muted)]">
              Compare offline GPU cracking cost for Argon2id, PBKDF2, bcrypt &amp; 2SKD.
            </small>
          </a>
        </div>
      </section>

      <Toast message={toastMessage} />
    </GeneratorLayout>
  )
}
