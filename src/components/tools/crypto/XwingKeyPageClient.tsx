import { useCallback, useEffect, useRef, useState } from 'react'
import {
  HYBRID_KEM_SPECS,
  generateHybridKemKeyPair,
  runHybridKemRoundTrip,
  type GeneratedHybridKemKeyPair,
  type HybridKemVariant,
  type MlKemRoundTripResult,
} from '@/lib/pqc'
import {
  GeneratorLayout,
  GeneratorControls,
  ControlField,
  Toast,
  useToast,
  useRegenerateHotkey,
  SecurityNotice,
  CodeBlock,
} from '@/components/preact'

type OutputFormat = 'base64' | 'hex'

const breadcrumbItems = [
  { name: 'Home', url: '/' },
  { name: 'Encryption Key Generators', url: '/encryption' },
  { name: 'X-Wing Hybrid Post-Quantum KEM Generator', url: '/xwing-key' },
]

const HOW_TO_STEPS = [
  {
    title: 'Pick your hybrid KEM profile',
    body: 'Choose X-Wing (ML-KEM-768 + X25519) for modern web/HPKE/age workflows, or ML-KEM-1024 + P-384 to bridge CNSA 1.0 and CNSA 2.0 in one handshake.',
  },
  {
    title: 'Store only the 32-byte seed privately',
    body: 'X-Wing private keys are just 32 random bytes—the same size as an X25519 or AES-256 key—and deterministically expand into both ML-KEM and elliptic-curve keypairs.',
  },
  {
    title: 'Verify hybrid encapsulation locally',
    body: 'Run the live playground below to combine both classical ECDH and post-quantum ML-KEM into one 256-bit shared secret.',
  },
]

function downloadText(filename: string, content: string) {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function KeyPanel({
  label,
  badge,
  hint,
  value,
  secret,
  downloadName,
  onCopied,
  onDownloaded,
}: {
  label: string
  badge?: string
  hint: string
  value: string
  secret?: boolean
  downloadName?: string
  onCopied: (label: string) => void
  onDownloaded?: (filename: string) => void
}) {
  const [copied, setCopied] = useState(false)
  const [revealed, setRevealed] = useState(!secret)

  useEffect(() => {
    setRevealed(!secret)
  }, [secret, value])

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
      onCopied(label)
      setTimeout(() => setCopied(false), 2000)
    } catch (error) {
      console.error('Failed to copy:', error)
    }
  }

  return (
    <div className="overflow-hidden rounded-[12px] border border-[var(--border)] bg-[var(--surface)]">
      <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-[var(--hairline)] bg-[var(--band)] px-4 py-2.5">
        <span className="flex flex-wrap items-center gap-2 text-14 font-semibold text-[var(--foreground)]">
          {label}
          {badge && <span className="badge badge-entropy">{badge}</span>}
          {secret && (
            <span className="rounded-full border border-[color-mix(in_srgb,var(--border)_60%,var(--destructive))] px-2 py-px text-12 font-semibold text-[var(--destructive)]">
              Keep secret
            </span>
          )}
        </span>
        <div className="flex items-center gap-2">
          {secret && (
            <button
              type="button"
              onClick={() => setRevealed((prev) => !prev)}
              className="min-h-8 rounded-[8px] border border-[var(--border-strong)] bg-[var(--surface)] px-3 text-13 font-semibold text-[var(--foreground)] transition-colors hover:border-[var(--accent)]"
            >
              {revealed ? 'Hide' : 'Reveal'}
            </button>
          )}
          {downloadName && (
            <button
              type="button"
              onClick={() => {
                downloadText(downloadName, `${value}\n`)
                onDownloaded?.(downloadName)
              }}
              className="min-h-8 rounded-[8px] border border-[var(--border-strong)] bg-[var(--surface)] px-3 text-13 font-semibold text-[var(--foreground)] transition-colors hover:border-[var(--accent)]"
            >
              Download
            </button>
          )}
          <button
            type="button"
            onClick={copy}
            className="min-h-8 rounded-[8px] border border-[var(--border-strong)] bg-[var(--surface)] px-3 text-13 font-semibold text-[var(--foreground)] transition-colors hover:border-[var(--accent)]"
          >
            {copied ? '✓ Copied' : 'Copy'}
          </button>
        </div>
      </div>
      <pre
        className={`max-h-72 overflow-auto whitespace-pre-wrap break-all px-4 py-3 font-mono text-13 leading-[1.55] text-[var(--body)] ${
          secret && !revealed ? 'select-none blur-[5px]' : ''
        }`}
      >
        {value}
      </pre>
      <p className="border-t border-[var(--hairline)] px-4 py-2 text-13 text-[var(--muted)]">{hint}</p>
    </div>
  )
}

export default function XwingKeyPageClient() {
  const [variant, setVariant] = useState<HybridKemVariant>('X-Wing')
  const [format, setFormat] = useState<OutputFormat>('base64')
  const [keyPair, setKeyPair] = useState<GeneratedHybridKemKeyPair | null>(null)
  const [roundTrip, setRoundTrip] = useState<MlKemRoundTripResult | null>(null)
  const [generating, setGenerating] = useState(false)
  const [toastMessage, flash] = useToast()
  const requestId = useRef(0)

  const spec = HYBRID_KEM_SPECS[variant]

  const generate = useCallback(async (target: HybridKemVariant): Promise<boolean> => {
    const id = ++requestId.current
    setGenerating(true)
    try {
      const next = await generateHybridKemKeyPair(target)
      if (id !== requestId.current) return false
      setKeyPair(next)
      setRoundTrip(null)
      return true
    } catch (error) {
      console.error('Failed to generate hybrid KEM key pair:', error)
      return false
    } finally {
      if (id === requestId.current) setGenerating(false)
    }
  }, [])

  useEffect(() => {
    generate(variant)
  }, [generate, variant])

  const handleRegenerate = useCallback(async () => {
    if (await generate(variant)) flash(`Generated new ${spec.displayName} key pair`)
  }, [generate, variant, spec.displayName, flash])

  useRegenerateHotkey(handleRegenerate)

  const handleEncapsulate = useCallback(() => {
    if (!keyPair) return
    const res = runHybridKemRoundTrip(keyPair.variant, keyPair.publicKey, keyPair.secretKey)
    setRoundTrip(res)
    flash('Hybrid shared secret encapsulated & verified')
  }, [keyPair, flash])

  const fileStem = variant.toLowerCase().replace(/[^a-z0-9]+/g, '-')

  const publicDisplay = keyPair
    ? format === 'base64'
      ? keyPair.publicKeyBase64
      : keyPair.publicKeyHex
    : ''

  const seedDisplay = keyPair
    ? format === 'base64'
      ? keyPair.seedBase64
      : keyPair.seedHex
    : ''

  return (
    <GeneratorLayout
      title="X-Wing Hybrid Post-Quantum KEM Generator (ML-KEM + ECC)"
      description="Generate real X-Wing (ML-KEM-768 + X25519), ML-KEM-768 + P-256, and ML-KEM-1024 + P-384 hybrid post-quantum key pairs locally in your browser. Defense-in-depth key exchange with compact 32-byte private seeds."
      breadcrumbItems={breadcrumbItems}
      howToSteps={HOW_TO_STEPS}
      howToHeading="How to use this hybrid KEM generator"
      storageCallout={
        <SecurityNotice type="info" title="Defense-in-depth · Secure if EITHER classical OR post-quantum holds">
          <p className="mb-2">
            Hybrid KEMs like <strong>X-Wing (ML-KEM-768 + X25519)</strong> combine classical elliptic-curve key
            agreement with NIST FIPS 203 ML-KEM inside a single combiner (SHA3-256). Even if a future breakthrough
            weakens one primitive, the combined 256-bit shared secret remains protected by the other. Need pure CNSA 2.0
            without classical ECC? Use our{' '}
            <a href="/ml-kem-key" className="font-semibold text-[var(--accent-strong)] hover:underline">ML-KEM-1024 generator</a>.
          </p>
          <a href="/guides/ml-kem-vs-ml-dsa-vs-slh-dsa" className="font-semibold text-[var(--accent-strong)] hover:underline">
            Hybrid X-Wing vs. Pure ML-KEM-1024 comparison →
          </a>
        </SecurityNotice>
      }
    >
      {/* Controls */}
      <GeneratorControls
        onGenerate={handleRegenerate}
        generateLabel={generating ? 'Generating…' : 'Generate hybrid key pair'}
      >
        <ControlField
          label="Hybrid Construction"
          htmlFor="xwing-variant"
          type="select"
          value={variant}
          onChange={(value) => setVariant(value as HybridKemVariant)}
          options={[
            { value: 'X-Wing', label: 'X-Wing (ML-KEM-768 + X25519 · IETF CFRG)' },
            { value: 'ML-KEM-1024+P-384', label: 'ML-KEM-1024 + P-384 (CNSA 1.0/2.0 Bridge)' },
            { value: 'ML-KEM-768+P-256', label: 'ML-KEM-768 + P-256 (QSF Hybrid)' },
          ]}
        />
        <ControlField
          label="Encoding"
          htmlFor="xwing-format"
          type="select"
          value={format}
          onChange={(value) => setFormat(value as OutputFormat)}
          options={[
            { value: 'base64', label: 'Base64' },
            { value: 'hex', label: 'Hexadecimal' },
          ]}
        />
        <div>
          <span className="form-label">Combiner</span>
          <p className="pt-2 font-mono text-13 text-[var(--muted)]">{spec.combiner}</p>
        </div>
      </GeneratorControls>

      {/* Generated key pair */}
      <section className="mb-6 overflow-hidden card shadow-[var(--shadow-sm)]">
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-[var(--hairline)] px-[18px] py-[13px]">
          <h2 className="flex flex-wrap items-center gap-2.5 text-15 font-semibold">
            Generated hybrid key pair
            <span className="badge badge-entropy">{spec.components}</span>
          </h2>
          <button
            type="button"
            onClick={handleRegenerate}
            disabled={generating}
            className="min-h-10 rounded-[9px] border border-[var(--border-strong)] bg-[var(--background)] px-[15px] text-14 font-semibold text-[var(--foreground)] transition-colors hover:border-[var(--accent)] disabled:opacity-60"
          >
            {generating ? 'Generating…' : '↻ Regenerate'}
          </button>
        </div>

        <div className="space-y-4 p-4">
          {keyPair ? (
            <>
              <div className="grid grid-cols-2 gap-3 rounded-[10px] border border-[var(--hairline)] bg-[var(--band)] p-3 text-13 sm:grid-cols-4">
                <div>
                  <span className="block text-[var(--muted)]">Public key</span>
                  <strong className="font-mono text-[var(--foreground)]">{spec.publicKeyBytes.toLocaleString()} B</strong>
                </div>
                <div>
                  <span className="block text-[var(--muted)]">Private seed</span>
                  <strong className="font-mono text-[var(--foreground)]">{spec.seedBytes} B</strong>
                </div>
                <div>
                  <span className="block text-[var(--muted)]">Ciphertext</span>
                  <strong className="font-mono text-[var(--foreground)]">{spec.ciphertextBytes.toLocaleString()} B</strong>
                </div>
                <div>
                  <span className="block text-[var(--muted)]">Shared secret</span>
                  <strong className="font-mono text-[var(--foreground)]">{spec.sharedSecretBytes} B (256-bit)</strong>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-[var(--hairline)] bg-[var(--surface)] px-3.5 py-2.5 text-13">
                <span className="text-[var(--muted)]">Public Key Fingerprint</span>
                <code className="break-all font-mono text-[var(--foreground)]">{keyPair.fingerprint}</code>
              </div>

              <KeyPanel
                label={`Hybrid Public Key (${format.toUpperCase()})`}
                badge={`${spec.publicKeyBytes} bytes`}
                hint={`Concatenated ${spec.components} public key (${spec.standard}). Share publicly so senders can encapsulate a hybrid shared secret.`}
                value={publicDisplay}
                downloadName={`${fileStem}-public.${format}.txt`}
                onCopied={(label) => flash(`${label} copied`)}
                onDownloaded={(file) => flash(`Downloaded ${file}`)}
              />

              <KeyPanel
                label={`Private Seed (${format.toUpperCase()})`}
                badge="32-byte seed"
                hint="256-bit root seed expanded via SHAKE256 into both the ML-KEM and elliptic-curve private keys. Keep strictly confidential."
                value={seedDisplay}
                secret
                downloadName={`${fileStem}-seed.${format}.txt`}
                onCopied={(label) => flash(`${label} copied`)}
                onDownloaded={(file) => flash(`Downloaded ${file}`)}
              />
            </>
          ) : (
            <p className="py-8 text-center text-14 text-[var(--muted)]">Generating your {spec.displayName} key pair…</p>
          )}
        </div>

        <div className="border-t border-[var(--hairline)] bg-[var(--band)] px-[18px] py-[11px] text-14 text-[var(--muted)]">
          {spec.summary}
        </div>
      </section>

      {/* Interactive Encapsulate / Decapsulate Playground */}
      <section className="mb-8 overflow-hidden card shadow-[var(--shadow-sm)]">
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-[var(--hairline)] px-[18px] py-[13px]">
          <div>
            <h2 className="text-15 font-semibold">Live Hybrid Encapsulate → Decapsulate Test</h2>
            <p className="text-13 text-[var(--muted)]">
              Combines classical ECDH + post-quantum ML-KEM into a single 256-bit symmetric key locally in your browser.
            </p>
          </div>
          <button
            type="button"
            onClick={handleEncapsulate}
            disabled={!keyPair}
            className="min-h-10 rounded-[9px] border border-[var(--border-strong)] bg-[var(--background)] px-[15px] text-14 font-semibold text-[var(--foreground)] transition-colors hover:border-[var(--accent)] disabled:opacity-60"
          >
            Run Hybrid Encapsulation
          </button>
        </div>

        <div className="p-4">
          {roundTrip ? (
            <div className="space-y-3 text-13">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-[var(--border)] bg-[var(--band)] px-3.5 py-2.5">
                <span className="font-semibold text-[var(--foreground)]">
                  {roundTrip.matched
                    ? `✓ Both sides derived the identical 256-bit ${spec.components} shared secret`
                    : '✗ Shared secret mismatch'}
                </span>
                <span className="font-mono text-[var(--muted)]">{roundTrip.cipherText.length} B ciphertext</span>
              </div>

              <div className="grid gap-3 md:grid-cols-2">
                <div className="rounded-[10px] border border-[var(--hairline)] bg-[var(--surface)] p-3">
                  <span className="mb-1 block font-semibold text-[var(--foreground)]">Sender shared secret</span>
                  <code className="block break-all font-mono text-12 text-[var(--body)]">
                    {roundTrip.senderSharedSecretHex}
                  </code>
                </div>
                <div className="rounded-[10px] border border-[var(--hairline)] bg-[var(--surface)] p-3">
                  <span className="mb-1 block font-semibold text-[var(--foreground)]">Recipient shared secret</span>
                  <code className="block break-all font-mono text-12 text-[var(--body)]">
                    {roundTrip.recipientSharedSecretHex}
                  </code>
                </div>
              </div>
            </div>
          ) : (
            <p className="text-14 text-[var(--muted)]">
              Click <strong>Run Hybrid Encapsulation</strong> to test a full {spec.components} key exchange right in your
              browser.
            </p>
          )}
        </div>
      </section>

      {/* Code example */}
      <section className="mb-8">
        <h2 className="mb-4 text-xl font-semibold">Using X-Wing in TypeScript / Node.js</h2>
        <CodeBlock
          filename="xwing.ts"
          code={`import { ml_kem768_x25519 } from '@noble/post-quantum/hybrid.js'

// X-Wing (draft-connolly-cfrg-xwing-kem): 32-byte seed -> 1216-byte pubkey
const { publicKey, secretKey } = ml_kem768_x25519.keygen()

// Sender encapsulates a hybrid shared secret (1120-byte ciphertext, 32-byte key)
const { cipherText, sharedSecret } = ml_kem768_x25519.encapsulate(publicKey)

// Recipient recovers the exact same 32-byte shared secret
const recovered = ml_kem768_x25519.decapsulate(cipherText, secretKey)`}
        />
      </section>

      {/* Related tools */}
      <section className="mb-8">
        <h2 className="mb-4 text-xl font-semibold">Related Post-Quantum Tools &amp; Guides</h2>
        <div className="grid gap-4 md:grid-cols-3">
          <a href="/ml-kem-key" className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-4 transition-colors hover:border-[var(--accent)]">
            <h3 className="mb-1 text-15 font-semibold text-[var(--accent-strong)]">ML-KEM-1024 (Pure FIPS 203) →</h3>
            <p className="text-13 text-[var(--muted)]">NSA CNSA 2.0 key encapsulation with OpenSSL 3.5+ PEM export.</p>
          </a>
          <a href="/ml-dsa-key" className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-4 transition-colors hover:border-[var(--accent)]">
            <h3 className="mb-1 text-15 font-semibold text-[var(--accent-strong)]">ML-DSA Signing Keys →</h3>
            <p className="text-13 text-[var(--muted)]">FIPS 204 post-quantum digital signatures (ML-DSA-44/65/87).</p>
          </a>
          <a href="/guides/ml-kem-vs-ml-dsa-vs-slh-dsa" className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-4 transition-colors hover:border-[var(--accent)]">
            <h3 className="mb-1 text-15 font-semibold text-[var(--accent-strong)]">PQC Algorithm Comparison →</h3>
            <p className="text-13 text-[var(--muted)]">Choose between X-Wing, ML-KEM, ML-DSA, and SLH-DSA.</p>
          </a>
        </div>
      </section>

      <Toast message={toastMessage} />
    </GeneratorLayout>
  )
}
