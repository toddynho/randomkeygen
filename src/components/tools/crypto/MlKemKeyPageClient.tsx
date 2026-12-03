import { useCallback, useEffect, useRef, useState } from 'react'
import {
  ML_KEM_SPECS,
  generateMlKemKeyPair,
  runMlKemRoundTrip,
  type GeneratedMlKemKeyPair,
  type MlKemRoundTripResult,
  type MlKemVariant,
} from '@/lib/pqc'
import {
  GeneratorLayout,
  GeneratorControls,
  ControlField,
  Toast,
  useToast,
  useRegenerateHotkey,
  SecurityNotice,
  TerminalCommand,
  CodeBlock,
} from '@/components/preact'

type OutputFormat = 'pem' | 'base64' | 'hex'

const breadcrumbItems = [
  { name: 'Home', url: '/' },
  { name: 'Encryption Key Generators', url: '/encryption' },
  { name: 'ML-KEM Post-Quantum Key Generator', url: '/ml-kem-key' },
]

const HOW_TO_STEPS = [
  {
    title: 'Select a FIPS 203 parameter set',
    body: 'Choose ML-KEM-1024 (default) for NSA CNSA 2.0 compliance and maximum quantum security, or ML-KEM-768 for standard TLS 1.3 and general web applications.',
  },
  {
    title: 'Export in PEM, Base64, or Hex',
    body: 'PEM exports standard RFC 9935 SPKI public keys and compact 64-byte PKCS#8 seed private keys accepted directly by OpenSSL 3.5+ and Go 1.24+.',
  },
  {
    title: 'Test encapsulation locally',
    body: 'Use the built-in encapsulation playground below to verify that a sender and recipient derive the exact same 256-bit shared secret without any network call.',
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
        className={`max-h-72 overflow-auto px-4 py-3 font-mono text-13 leading-[1.55] text-[var(--body)] ${
          secret && !revealed ? 'select-none blur-[5px]' : ''
        } ${value.includes('\n') ? 'whitespace-pre' : 'whitespace-pre-wrap break-all'}`}
      >
        {value}
      </pre>
      <p className="border-t border-[var(--hairline)] px-4 py-2 text-13 text-[var(--muted)]">{hint}</p>
    </div>
  )
}

export default function MlKemKeyPageClient() {
  const [variant, setVariant] = useState<MlKemVariant>('ML-KEM-1024')
  const [format, setFormat] = useState<OutputFormat>('pem')
  const [keyPair, setKeyPair] = useState<GeneratedMlKemKeyPair | null>(null)
  const [roundTrip, setRoundTrip] = useState<MlKemRoundTripResult | null>(null)
  const [generating, setGenerating] = useState(false)
  const [toastMessage, flash] = useToast()
  const requestId = useRef(0)

  const spec = ML_KEM_SPECS[variant]

  const generate = useCallback(async (target: MlKemVariant): Promise<boolean> => {
    const id = ++requestId.current
    setGenerating(true)
    try {
      const next = await generateMlKemKeyPair(target)
      if (id !== requestId.current) return false
      setKeyPair(next)
      setRoundTrip(null)
      return true
    } catch (error) {
      console.error('Failed to generate ML-KEM key pair:', error)
      return false
    } finally {
      if (id === requestId.current) setGenerating(false)
    }
  }, [])

  useEffect(() => {
    generate(variant)
  }, [generate, variant])

  const handleRegenerate = useCallback(async () => {
    if (await generate(variant)) flash(`Generated new ${variant} key pair`)
  }, [generate, variant, flash])

  useRegenerateHotkey(handleRegenerate)

  const handleEncapsulate = useCallback(() => {
    if (!keyPair) return
    const result = runMlKemRoundTrip(keyPair.variant, keyPair.publicKey, keyPair.secretKey)
    setRoundTrip(result)
    flash('Encapsulated & verified 256-bit shared secret')
  }, [keyPair, flash])

  const fileStem = variant.toLowerCase().replace(/[^a-z0-9]+/g, '-')

  const publicDisplay = keyPair
    ? format === 'pem'
      ? keyPair.publicKeyPem
      : format === 'base64'
        ? keyPair.publicKeyBase64
        : keyPair.publicKeyHex
    : ''

  const privateDisplay = keyPair
    ? format === 'pem'
      ? keyPair.privateKeySeedPem
      : format === 'base64'
        ? keyPair.seedBase64
        : keyPair.seedHex
    : ''

  const expandedDisplay = keyPair
    ? format === 'hex'
      ? keyPair.secretKeyHex
      : keyPair.secretKeyBase64
    : ''

  return (
    <GeneratorLayout
      title="ML-KEM Post-Quantum Key Generator (FIPS 203)"
      description="Generate real NIST FIPS 203 ML-KEM (formerly CRYSTALS-Kyber) post-quantum key encapsulation pairs locally in your browser. Exports OpenSSL 3.5+ and RFC 9935 compatible SPKI & PKCS#8 seed PEM keys."
      breadcrumbItems={breadcrumbItems}
      howToSteps={HOW_TO_STEPS}
      howToHeading="How to use this ML-KEM generator"
      storageCallout={
        <SecurityNotice type="info" title="100% client-side · OpenSSL 3.5+ & CNSA 2.0 compatible">
          <p className="mb-2">
            Keys are generated locally in your browser using <code>crypto.getRandomValues()</code> entropy and the
            audited <code>@noble/post-quantum</code> FIPS 203 implementation—zero network calls. Private PEMs use the
            compact 64-byte <strong>RFC 9935 seed-only PKCS#8</strong> format supported by OpenSSL 3.5+ and Go 1.24+.
            For production secrets, generate keys directly on your target host or HSM.
          </p>
          <div className="flex flex-wrap gap-4">
            <a href="/guides/post-quantum-cryptography" className="font-semibold text-[var(--accent-strong)] hover:underline">
              Post-quantum cryptography guide →
            </a>
            <a href="/guides/cnsa-2-migration-guide" className="font-semibold text-[var(--accent-strong)] hover:underline">
              CNSA 2.0 migration checklist →
            </a>
          </div>
        </SecurityNotice>
      }
    >
      {/* Controls */}
      <GeneratorControls
        onGenerate={handleRegenerate}
        generateLabel={generating ? 'Generating…' : 'Generate ML-KEM key pair'}
      >
        <ControlField
          label="Parameter Set"
          htmlFor="mlkem-variant"
          type="select"
          value={variant}
          onChange={(value) => setVariant(value as MlKemVariant)}
          options={[
            { value: 'ML-KEM-1024', label: 'ML-KEM-1024 (CNSA 2.0 · Level 5)' },
            { value: 'ML-KEM-768', label: 'ML-KEM-768 (Web/TLS · Level 3)' },
            { value: 'ML-KEM-512', label: 'ML-KEM-512 (Compact · Level 1)' },
          ]}
        />
        <ControlField
          label="Output Format"
          htmlFor="mlkem-format"
          type="select"
          value={format}
          onChange={(value) => setFormat(value as OutputFormat)}
          options={[
            { value: 'pem', label: 'PEM (RFC 9935 SPKI + PKCS#8 Seed)' },
            { value: 'base64', label: 'Raw Base64' },
            { value: 'hex', label: 'Raw Hex' },
          ]}
        />
        <div>
          <span className="form-label">Standard &amp; OID</span>
          <p className="pt-2 font-mono text-13 text-[var(--muted)]">
            {spec.fips} · {spec.oid}
          </p>
        </div>
      </GeneratorControls>

      {/* Generated key pair */}
      <section className="mb-6 overflow-hidden card shadow-[var(--shadow-sm)]">
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-[var(--hairline)] px-[18px] py-[13px]">
          <h2 className="flex flex-wrap items-center gap-2.5 text-15 font-semibold">
            Generated ML-KEM key pair
            <span className="badge badge-entropy">{variant}</span>
            {spec.cnsa2 && <span className="badge badge-entropy">CNSA 2.0</span>}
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
                  <span className="block text-[var(--muted)]">Expanded SK</span>
                  <strong className="font-mono text-[var(--foreground)]">{spec.secretKeyBytes.toLocaleString()} B</strong>
                </div>
                <div>
                  <span className="block text-[var(--muted)]">Ciphertext / Secret</span>
                  <strong className="font-mono text-[var(--foreground)]">
                    {spec.ciphertextBytes.toLocaleString()} B / {spec.sharedSecretBytes} B
                  </strong>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-[var(--hairline)] bg-[var(--surface)] px-3.5 py-2.5 text-13">
                <span className="text-[var(--muted)]">SPKI Fingerprint</span>
                <code className="break-all font-mono text-[var(--foreground)]">{keyPair.fingerprint}</code>
              </div>

              <KeyPanel
                label={format === 'pem' ? 'Public key (SPKI PEM)' : `Public key (Raw ${format.toUpperCase()})`}
                badge={`${spec.publicKeyBytes} bytes`}
                hint="Safe to share. Peers encapsulate a random 256-bit shared secret to this key."
                value={publicDisplay}
                downloadName={format === 'pem' ? `${fileStem}-public.pem` : `${fileStem}-public.${format}.txt`}
                onCopied={(label) => flash(`${label} copied`)}
                onDownloaded={(file) => flash(`Downloaded ${file}`)}
              />

              <KeyPanel
                label={
                  format === 'pem'
                    ? 'Private key (PKCS#8 Seed PEM)'
                    : `Private seed (d || z · ${format.toUpperCase()})`
                }
                badge="64-byte seed"
                hint="Compact RFC 9935 seed format (d || z). Directly accepted by OpenSSL 3.5+ and deterministically expands to the full decapsulation key."
                value={privateDisplay}
                secret
                downloadName={format === 'pem' ? `${fileStem}-private.pem` : `${fileStem}-seed.${format}.txt`}
                onCopied={(label) => flash(`${label} copied`)}
                onDownloaded={(file) => flash(`Downloaded ${file}`)}
              />

              {format !== 'pem' && (
                <KeyPanel
                  label={`Expanded decapsulation key (dk · ${format.toUpperCase()})`}
                  badge={`${spec.secretKeyBytes} bytes`}
                  hint="Full FIPS 203 expanded secret key derived from the 64-byte seed above."
                  value={expandedDisplay}
                  secret
                  onCopied={(label) => flash(`${label} copied`)}
                />
              )}
            </>
          ) : (
            <p className="py-8 text-center text-14 text-[var(--muted)]">Generating your {variant} key pair…</p>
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
            <h2 className="text-15 font-semibold">Live KEM Encapsulation &amp; Decapsulation Test</h2>
            <p className="text-13 text-[var(--muted)]">
              Unlike RSA encryption, a Key Encapsulation Mechanism (KEM) generates a fresh 256-bit shared secret and
              wraps it into a ciphertext for AES-256-GCM.
            </p>
          </div>
          <button
            type="button"
            onClick={handleEncapsulate}
            disabled={!keyPair}
            className="min-h-10 rounded-[9px] border border-[var(--border-strong)] bg-[var(--background)] px-[15px] text-14 font-semibold text-[var(--foreground)] transition-colors hover:border-[var(--accent)] disabled:opacity-60"
          >
            Run Encapsulate → Decapsulate
          </button>
        </div>

        <div className="p-4">
          {roundTrip ? (
            <div className="space-y-3 text-13">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-[var(--border)] bg-[var(--band)] px-3.5 py-2.5">
                <span className="font-semibold text-[var(--foreground)]">
                  {roundTrip.matched
                    ? '✓ Shared secrets match bit-for-bit (256-bit symmetric key ready for AES-256-GCM)'
                    : '✗ Shared secret mismatch'}
                </span>
                <span className="font-mono text-[var(--muted)]">{roundTrip.cipherText.length} B ciphertext</span>
              </div>

              <div className="grid gap-3 md:grid-cols-2">
                <div className="rounded-[10px] border border-[var(--hairline)] bg-[var(--surface)] p-3">
                  <span className="mb-1 block font-semibold text-[var(--foreground)]">
                    Sender shared secret (encapsulate)
                  </span>
                  <code className="block break-all font-mono text-12 text-[var(--body)]">
                    {roundTrip.senderSharedSecretHex}
                  </code>
                </div>
                <div className="rounded-[10px] border border-[var(--hairline)] bg-[var(--surface)] p-3">
                  <span className="mb-1 block font-semibold text-[var(--foreground)]">
                    Recipient shared secret (decapsulate)
                  </span>
                  <code className="block break-all font-mono text-12 text-[var(--body)]">
                    {roundTrip.recipientSharedSecretHex}
                  </code>
                </div>
              </div>

              <div className="rounded-[10px] border border-[var(--hairline)] bg-[var(--surface)] p-3">
                <div className="mb-1 flex items-center justify-between">
                  <span className="font-semibold text-[var(--foreground)]">
                    Encapsulated ciphertext ({roundTrip.cipherText.length} bytes, Base64)
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(roundTrip.cipherTextBase64)
                      flash('Ciphertext copied')
                    }}
                    className="rounded-[6px] border border-[var(--border-strong)] px-2.5 py-0.5 text-12 font-semibold text-[var(--foreground)] hover:border-[var(--accent)]"
                  >
                    Copy
                  </button>
                </div>
                <pre className="max-h-28 overflow-auto whitespace-pre-wrap break-all font-mono text-12 text-[var(--muted)]">
                  {roundTrip.cipherTextBase64}
                </pre>
              </div>
            </div>
          ) : (
            <p className="text-14 text-[var(--muted)]">
              Click <strong>Run Encapsulate → Decapsulate</strong> to simulate a sender encapsulating a random 32-byte
              shared secret to your {variant} public key and your private key recovering the identical secret.
            </p>
          )}
        </div>
      </section>

      {/* Parameter & Size Comparison */}
      <section className="mb-8">
        <h2 className="mb-4 text-xl font-semibold">ML-KEM Parameter Comparison vs. Classical Key Exchange</h2>
        <div className="overflow-x-auto rounded-[12px] border border-[var(--border)]">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="bg-[var(--band)] text-left">
                <th className="border-b border-[var(--border)] px-4 py-2.5 font-semibold">Algorithm</th>
                <th className="border-b border-[var(--border)] px-4 py-2.5 font-semibold">Quantum Safe?</th>
                <th className="border-b border-[var(--border)] px-4 py-2.5 font-semibold">Public Key</th>
                <th className="border-b border-[var(--border)] px-4 py-2.5 font-semibold">Ciphertext</th>
                <th className="border-b border-[var(--border)] px-4 py-2.5 font-semibold">Recommended Use</th>
              </tr>
            </thead>
            <tbody className="text-[var(--body)]">
              <tr>
                <td className="border-b border-[var(--hairline)] px-4 py-2 font-mono">X25519 (ECDH)</td>
                <td className="border-b border-[var(--hairline)] px-4 py-2 font-semibold text-[var(--destructive)]">No</td>
                <td className="border-b border-[var(--hairline)] px-4 py-2 font-mono">32 B</td>
                <td className="border-b border-[var(--hairline)] px-4 py-2 font-mono">32 B</td>
                <td className="border-b border-[var(--hairline)] px-4 py-2">Pair with ML-KEM-768 in hybrid TLS/SSH</td>
              </tr>
              <tr className="bg-[var(--band)]">
                <td className="border-b border-[var(--hairline)] px-4 py-2 font-mono">RSA-4096</td>
                <td className="border-b border-[var(--hairline)] px-4 py-2 font-semibold text-[var(--destructive)]">No</td>
                <td className="border-b border-[var(--hairline)] px-4 py-2 font-mono">512 B</td>
                <td className="border-b border-[var(--hairline)] px-4 py-2 font-mono">512 B</td>
                <td className="border-b border-[var(--hairline)] px-4 py-2">Legacy compatibility only</td>
              </tr>
              <tr>
                <td className="border-b border-[var(--hairline)] px-4 py-2 font-mono">ML-KEM-512</td>
                <td className="border-b border-[var(--hairline)] px-4 py-2 font-semibold text-[var(--accent-strong)]">Yes (Level 1)</td>
                <td className="border-b border-[var(--hairline)] px-4 py-2 font-mono">800 B</td>
                <td className="border-b border-[var(--hairline)] px-4 py-2 font-mono">768 B</td>
                <td className="border-b border-[var(--hairline)] px-4 py-2">Constrained IoT / tight packet budgets</td>
              </tr>
              <tr className="bg-[var(--band)]">
                <td className="border-b border-[var(--hairline)] px-4 py-2 font-mono">ML-KEM-768</td>
                <td className="border-b border-[var(--hairline)] px-4 py-2 font-semibold text-[var(--accent-strong)]">Yes (Level 3)</td>
                <td className="border-b border-[var(--hairline)] px-4 py-2 font-mono">1,184 B</td>
                <td className="border-b border-[var(--hairline)] px-4 py-2 font-mono">1,088 B</td>
                <td className="border-b border-[var(--hairline)] px-4 py-2">Commercial web default (TLS 1.3 X25519MLKEM768)</td>
              </tr>
              <tr>
                <td className="px-4 py-2 font-mono">ML-KEM-1024</td>
                <td className="px-4 py-2 font-semibold text-[var(--accent-strong)]">Yes (Level 5 · CNSA 2.0)</td>
                <td className="px-4 py-2 font-mono">1,568 B</td>
                <td className="px-4 py-2 font-mono">1,568 B</td>
                <td className="px-4 py-2">NSA CNSA 2.0, defense, long-lived confidentiality</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* CLI & Code Examples */}
      <section className="mb-8">
        <h2 className="mb-4 text-xl font-semibold">Generate &amp; Use Locally (OpenSSL 3.5+, Go, Node.js)</h2>
        <div className="mb-6 space-y-3">
          <TerminalCommand
            command={`openssl genpkey -algorithm ${variant} -out ${fileStem}-private.pem`}
            description={`Generate ${variant} private key locally (OpenSSL 3.5+)`}
          />
          <TerminalCommand
            command={`openssl pkey -in ${fileStem}-private.pem -pubout -out ${fileStem}-public.pem`}
            description="Extract SPKI public key (also verifies PEM downloaded above)"
          />
          <TerminalCommand
            command={`openssl pkeyutl -encap -inkey ${fileStem}-public.pem -pubin -out ct.bin -secret ss1.bin`}
            description="Encapsulate a 256-bit shared secret with the public key"
          />
          <TerminalCommand
            command={`openssl pkeyutl -decap -inkey ${fileStem}-private.pem -in ct.bin -out ss2.bin && cmp ss1.bin ss2.bin`}
            description="Decapsulate with the private key and confirm identical secrets"
          />
        </div>

        <div className="space-y-6">
          <div>
            <h3 className="mb-3 text-lg font-semibold">Go 1.24+ Standard Library (crypto/mlkem)</h3>
            <CodeBlock
              filename="mlkem_demo.go"
              code={`package main

import (
\t"crypto/mlkem"
\t"fmt"
)

func main() {
\tdk, err := mlkem.GenerateKey1024()
\tif err != nil {
\t\tpanic(err)
\t}
\tek := dk.EncapsulationKey()

\t// Sender encapsulates a fresh 32-byte shared secret for AES-256-GCM
\tsharedSecret, ciphertext := ek.Encapsulate()

\t// Recipient decapsulates the exact same 32-byte shared secret
\trecovered, err := dk.Decapsulate(ciphertext)
\tif err != nil {
\t\tpanic(err)
\t}
\tfmt.Printf("Matched: %v (%d-byte key)\\n", string(sharedSecret) == string(recovered), len(recovered))
}`}
            />
          </div>

          <div>
            <h3 className="mb-3 text-lg font-semibold">TypeScript / Node.js (@noble/post-quantum)</h3>
            <CodeBlock
              filename="mlkem.ts"
              code={`import { ml_kem1024 } from '@noble/post-quantum/ml-kem.js'

const { publicKey, secretKey } = ml_kem1024.keygen()
const { cipherText, sharedSecret } = ml_kem1024.encapsulate(publicKey)
const recovered = ml_kem1024.decapsulate(cipherText, secretKey)

// Use recovered (32 bytes) as an AES-256-GCM key via HKDF`}
            />
          </div>
        </div>
      </section>

      {/* Related tools */}
      <section className="mb-8">
        <h2 className="mb-4 text-xl font-semibold">Related Post-Quantum &amp; Encryption Tools</h2>
        <div className="grid gap-4 md:grid-cols-4">
          <a href="/xwing-key" className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-4 transition-colors hover:border-[var(--accent)]">
            <h3 className="mb-1 text-15 font-semibold text-[var(--accent-strong)]">X-Wing Hybrid KEM →</h3>
            <p className="text-13 text-[var(--muted)]">ML-KEM-768 + X25519 &amp; ML-KEM-1024 + P-384 defense-in-depth.</p>
          </a>
          <a href="/ml-dsa-key" className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-4 transition-colors hover:border-[var(--accent)]">
            <h3 className="mb-1 text-15 font-semibold text-[var(--accent-strong)]">ML-DSA Signing Keys →</h3>
            <p className="text-13 text-[var(--muted)]">FIPS 204 post-quantum digital signatures (ML-DSA-44/65/87).</p>
          </a>
          <a href="/slh-dsa-key" className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-4 transition-colors hover:border-[var(--accent)]">
            <h3 className="mb-1 text-15 font-semibold text-[var(--accent-strong)]">SLH-DSA Hash Keys →</h3>
            <p className="text-13 text-[var(--muted)]">FIPS 205 SPHINCS+ hash-only signatures (zero lattice risk).</p>
          </a>
          <a href="/guides/ml-kem-vs-ml-dsa-vs-slh-dsa" className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-4 transition-colors hover:border-[var(--accent)]">
            <h3 className="mb-1 text-15 font-semibold text-[var(--accent-strong)]">PQC Algorithm Comparison →</h3>
            <p className="text-13 text-[var(--muted)]">Byte budgets &amp; when to choose ML-KEM, ML-DSA, SLH-DSA, or X-Wing.</p>
          </a>
        </div>
      </section>

      {/* FAQ */}
      <section className="mb-8">
        <h2 className="mb-4 text-xl font-semibold">Frequently Asked Questions</h2>
        <div className="space-y-4">
          {[
            {
              q: 'What is the difference between ML-KEM-768 and ML-KEM-1024?',
              a: 'Both are standardized in NIST FIPS 203. ML-KEM-768 targets NIST Category 3 (~AES-192) and is the default inside TLS 1.3 hybrid X25519MLKEM768. ML-KEM-1024 targets NIST Category 5 (~AES-256) and is the mandatory key-establishment parameter set under the NSA’s CNSA 2.0 standard.',
            },
            {
              q: 'Why is the private key PEM only ~100 bytes when ML-KEM-1024 secret keys are 3,168 bytes?',
              a: 'Per RFC 9935 and modern OpenSSL 3.5+ / Go conventions, ML-KEM private keys are stored as a 64-byte random seed (d || z) inside PKCS#8. Any compliant library deterministically expands that 64-byte seed into the full 3,168-byte decapsulation key on load, saving space and preventing key-mismatch bugs.',
            },
            {
              q: 'Can I encrypt an arbitrary message directly with ML-KEM?',
              a: 'No—ML-KEM is a Key Encapsulation Mechanism (KEM), not a direct message cipher. Use ML-KEM to establish a 32-byte shared secret, pass it through HKDF if needed, and encrypt your payload with AES-256-GCM or ChaCha20-Poly1305.',
            },
          ].map((faq) => (
            <div key={faq.q} className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-4">
              <h3 className="mb-2 text-15 font-semibold">{faq.q}</h3>
              <p className="text-14 leading-[1.6] text-[var(--muted)]">{faq.a}</p>
            </div>
          ))}
        </div>
      </section>

      <Toast message={toastMessage} />
    </GeneratorLayout>
  )
}
