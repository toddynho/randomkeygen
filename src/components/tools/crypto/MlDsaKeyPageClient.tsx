import { useCallback, useEffect, useRef, useState } from 'react'
import {
  ML_DSA_SPECS,
  generateMlDsaKeyPair,
  signMlDsaMessage,
  verifyMlDsaMessage,
  type GeneratedMlDsaKeyPair,
  type MlDsaVariant,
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
  { name: 'ML-DSA Post-Quantum Signing Key Generator', url: '/ml-dsa-key' },
]

const HOW_TO_STEPS = [
  {
    title: 'Choose an ML-DSA parameter set',
    body: 'Pick ML-DSA-87 (default) for NSA CNSA 2.0 compliance and Category 5 security, or ML-DSA-65 for general commercial signing with smaller 3.3 KB signatures.',
  },
  {
    title: 'Export RFC 9881 PEM or raw bytes',
    body: 'Download standard SPKI public keys and compact 32-byte PKCS#8 seed private keys accepted directly by OpenSSL 3.5+.',
  },
  {
    title: 'Sign and verify locally',
    body: 'Use the interactive signature playground below to sign any message, inspect real FIPS 204 signature sizes, and test tamper detection.',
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

export default function MlDsaKeyPageClient() {
  const [variant, setVariant] = useState<MlDsaVariant>('ML-DSA-87')
  const [format, setFormat] = useState<OutputFormat>('pem')
  const [keyPair, setKeyPair] = useState<GeneratedMlDsaKeyPair | null>(null)
  const [generating, setGenerating] = useState(false)
  const [message, setMessage] = useState('Release v2.4.0 artifact manifest — verified with CNSA 2.0 ML-DSA')
  const [signedState, setSignedState] = useState<{
    signature: Uint8Array
    signatureBase64: string
    signedMessage: string
  } | null>(null)
  const [toastMessage, flash] = useToast()
  const requestId = useRef(0)

  const spec = ML_DSA_SPECS[variant]

  const generate = useCallback(async (target: MlDsaVariant): Promise<boolean> => {
    const id = ++requestId.current
    setGenerating(true)
    try {
      const next = await generateMlDsaKeyPair(target)
      if (id !== requestId.current) return false
      setKeyPair(next)
      setSignedState(null)
      return true
    } catch (error) {
      console.error('Failed to generate ML-DSA key pair:', error)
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

  const handleSign = useCallback(() => {
    if (!keyPair) return
    const { signature, signatureBase64 } = signMlDsaMessage(keyPair.variant, message, keyPair.secretKey)
    setSignedState({ signature, signatureBase64, signedMessage: message })
    flash(`Signed message with ${keyPair.variant} (${signature.length.toLocaleString()} B signature)`)
  }, [keyPair, message, flash])

  const isSignatureValid =
    keyPair && signedState
      ? verifyMlDsaMessage(keyPair.variant, signedState.signature, message, keyPair.publicKey)
      : null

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
      title="ML-DSA Post-Quantum Signing Key Generator (FIPS 204)"
      description="Generate real NIST FIPS 204 ML-DSA (formerly CRYSTALS-Dilithium) post-quantum digital signature key pairs locally in your browser. Exports OpenSSL 3.5+ and RFC 9881 compatible SPKI & PKCS#8 seed PEM keys."
      breadcrumbItems={breadcrumbItems}
      howToSteps={HOW_TO_STEPS}
      howToHeading="How to use this ML-DSA generator"
      storageCallout={
        <SecurityNotice type="info" title="100% client-side · OpenSSL 3.5+ & CNSA 2.0 compatible">
          <p className="mb-2">
            Keys are generated locally in your browser using <code>crypto.getRandomValues()</code> and the audited{' '}
            <code>@noble/post-quantum</code> FIPS 204 implementation—never transmitted over the network. Private PEMs
            use the compact 32-byte <strong>RFC 9881 seed-only PKCS#8</strong> encoding accepted by OpenSSL 3.5+. For
            production code signing or CA roots, generate keys inside an HSM or air-gapped machine.
          </p>
          <div className="flex flex-wrap gap-4">
            <a href="/ml-kem-key" className="font-semibold text-[var(--accent-strong)] hover:underline">
              Need key exchange? ML-KEM (FIPS 203) →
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
        generateLabel={generating ? 'Generating…' : 'Generate ML-DSA key pair'}
      >
        <ControlField
          label="Parameter Set"
          htmlFor="mldsa-variant"
          type="select"
          value={variant}
          onChange={(value) => setVariant(value as MlDsaVariant)}
          options={[
            { value: 'ML-DSA-87', label: 'ML-DSA-87 (CNSA 2.0 · Level 5)' },
            { value: 'ML-DSA-65', label: 'ML-DSA-65 (Commercial · Level 3)' },
            { value: 'ML-DSA-44', label: 'ML-DSA-44 (Compact · Level 2)' },
          ]}
        />
        <ControlField
          label="Output Format"
          htmlFor="mldsa-format"
          type="select"
          value={format}
          onChange={(value) => setFormat(value as OutputFormat)}
          options={[
            { value: 'pem', label: 'PEM (RFC 9881 SPKI + PKCS#8 Seed)' },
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
            Generated ML-DSA signing key pair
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
                  <span className="block text-[var(--muted)]">Signature size</span>
                  <strong className="font-mono text-[var(--foreground)]">{spec.signatureBytes.toLocaleString()} B</strong>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-[var(--hairline)] bg-[var(--surface)] px-3.5 py-2.5 text-13">
                <span className="text-[var(--muted)]">SPKI Fingerprint</span>
                <code className="break-all font-mono text-[var(--foreground)]">{keyPair.fingerprint}</code>
              </div>

              <KeyPanel
                label={format === 'pem' ? 'Public key (SPKI PEM)' : `Public key (Raw ${format.toUpperCase()})`}
                badge={`${spec.publicKeyBytes} bytes`}
                hint="Share publicly to verify ML-DSA signatures on certificates, packages, JWTs, or firmware."
                value={publicDisplay}
                downloadName={format === 'pem' ? `${fileStem}-public.pem` : `${fileStem}-public.${format}.txt`}
                onCopied={(label) => flash(`${label} copied`)}
                onDownloaded={(file) => flash(`Downloaded ${file}`)}
              />

              <KeyPanel
                label={
                  format === 'pem'
                    ? 'Private key (PKCS#8 Seed PEM)'
                    : `Private seed (ξ · ${format.toUpperCase()})`
                }
                badge="32-byte seed"
                hint="Compact RFC 9881 32-byte seed format. Directly accepted by OpenSSL 3.5+ and expands deterministically to the full signing key."
                value={privateDisplay}
                secret
                downloadName={format === 'pem' ? `${fileStem}-private.pem` : `${fileStem}-seed.${format}.txt`}
                onCopied={(label) => flash(`${label} copied`)}
                onDownloaded={(file) => flash(`Downloaded ${file}`)}
              />

              {format !== 'pem' && (
                <KeyPanel
                  label={`Expanded signing key (sk · ${format.toUpperCase()})`}
                  badge={`${spec.secretKeyBytes} bytes`}
                  hint="Full FIPS 204 expanded signing key derived from the 32-byte seed above."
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

      {/* Interactive Sign & Verify Playground */}
      <section className="mb-8 overflow-hidden card shadow-[var(--shadow-sm)]">
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-[var(--hairline)] px-[18px] py-[13px]">
          <div>
            <h2 className="text-15 font-semibold">Live ML-DSA Sign &amp; Verify Playground</h2>
            <p className="text-13 text-[var(--muted)]">
              Sign a message below, then edit a single character to watch FIPS 204 verification reject tampering in real time.
            </p>
          </div>
          <button
            type="button"
            onClick={handleSign}
            disabled={!keyPair}
            className="min-h-10 rounded-[9px] border border-[var(--border-strong)] bg-[var(--background)] px-[15px] text-14 font-semibold text-[var(--foreground)] transition-colors hover:border-[var(--accent)] disabled:opacity-60"
          >
            Sign Message
          </button>
        </div>

        <div className="space-y-4 p-4">
          <div>
            <label htmlFor="mldsa-message" className="form-label mb-1.5 block">
              Message to sign / verify
            </label>
            <textarea
              id="mldsa-message"
              rows={3}
              value={message}
              onInput={(e) => setMessage((e.currentTarget as HTMLTextAreaElement).value)}
              className="w-full rounded-[10px] border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5 font-mono text-13 text-[var(--foreground)] focus:border-[var(--accent)] focus:outline-none"
            />
          </div>

          {signedState && (
            <div className="space-y-3 text-13">
              <div
                className={`flex flex-wrap items-center justify-between gap-2 rounded-[10px] border px-3.5 py-2.5 ${
                  isSignatureValid
                    ? 'border-[var(--border)] bg-[var(--band)] text-[var(--foreground)]'
                    : 'border-[color-mix(in_srgb,var(--border)_60%,var(--destructive))] bg-[color-mix(in_srgb,var(--background)_95%,var(--destructive))] text-[var(--destructive)]'
                }`}
              >
                <span className="font-semibold">
                  {isSignatureValid
                    ? `✓ Valid ${variant} signature for current message`
                    : '✗ Signature verification FAILED — message was modified after signing'}
                </span>
                <span className="font-mono text-[var(--muted)]">
                  {signedState.signature.length.toLocaleString()} bytes
                </span>
              </div>

              <div className="rounded-[10px] border border-[var(--hairline)] bg-[var(--surface)] p-3">
                <div className="mb-1 flex items-center justify-between">
                  <span className="font-semibold text-[var(--foreground)]">
                    Detached Signature ({signedState.signature.length.toLocaleString()} bytes, Base64)
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(signedState.signatureBase64)
                      flash('Signature copied')
                    }}
                    className="rounded-[6px] border border-[var(--border-strong)] px-2.5 py-0.5 text-12 font-semibold text-[var(--foreground)] hover:border-[var(--accent)]"
                  >
                    Copy
                  </button>
                </div>
                <pre className="max-h-32 overflow-auto whitespace-pre-wrap break-all font-mono text-12 text-[var(--muted)]">
                  {signedState.signatureBase64}
                </pre>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Parameter & Size Comparison */}
      <section className="mb-8">
        <h2 className="mb-4 text-xl font-semibold">ML-DSA Parameter Comparison vs. Classical Signatures</h2>
        <div className="overflow-x-auto rounded-[12px] border border-[var(--border)]">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="bg-[var(--band)] text-left">
                <th className="border-b border-[var(--border)] px-4 py-2.5 font-semibold">Algorithm</th>
                <th className="border-b border-[var(--border)] px-4 py-2.5 font-semibold">Quantum Safe?</th>
                <th className="border-b border-[var(--border)] px-4 py-2.5 font-semibold">Public Key</th>
                <th className="border-b border-[var(--border)] px-4 py-2.5 font-semibold">Signature</th>
                <th className="border-b border-[var(--border)] px-4 py-2.5 font-semibold">Best Fit</th>
              </tr>
            </thead>
            <tbody className="text-[var(--body)]">
              <tr>
                <td className="border-b border-[var(--hairline)] px-4 py-2 font-mono">Ed25519 / P-256</td>
                <td className="border-b border-[var(--hairline)] px-4 py-2 font-semibold text-[var(--destructive)]">No</td>
                <td className="border-b border-[var(--hairline)] px-4 py-2 font-mono">32–64 B</td>
                <td className="border-b border-[var(--hairline)] px-4 py-2 font-mono">64 B</td>
                <td className="border-b border-[var(--hairline)] px-4 py-2">Existing SSH/WebAuthn until PQ auth rolls out</td>
              </tr>
              <tr className="bg-[var(--band)]">
                <td className="border-b border-[var(--hairline)] px-4 py-2 font-mono">RSA-4096</td>
                <td className="border-b border-[var(--hairline)] px-4 py-2 font-semibold text-[var(--destructive)]">No</td>
                <td className="border-b border-[var(--hairline)] px-4 py-2 font-mono">512 B</td>
                <td className="border-b border-[var(--hairline)] px-4 py-2 font-mono">512 B</td>
                <td className="border-b border-[var(--hairline)] px-4 py-2">Legacy PKI compatibility</td>
              </tr>
              <tr>
                <td className="border-b border-[var(--hairline)] px-4 py-2 font-mono">ML-DSA-44</td>
                <td className="border-b border-[var(--hairline)] px-4 py-2 font-semibold text-[var(--accent-strong)]">Yes (Level 2)</td>
                <td className="border-b border-[var(--hairline)] px-4 py-2 font-mono">1,312 B</td>
                <td className="border-b border-[var(--hairline)] px-4 py-2 font-mono">2,420 B</td>
                <td className="border-b border-[var(--hairline)] px-4 py-2">Size-sensitive PQ certificates &amp; tokens</td>
              </tr>
              <tr className="bg-[var(--band)]">
                <td className="border-b border-[var(--hairline)] px-4 py-2 font-mono">ML-DSA-65</td>
                <td className="border-b border-[var(--hairline)] px-4 py-2 font-semibold text-[var(--accent-strong)]">Yes (Level 3)</td>
                <td className="border-b border-[var(--hairline)] px-4 py-2 font-mono">1,952 B</td>
                <td className="border-b border-[var(--hairline)] px-4 py-2 font-mono">3,309 B</td>
                <td className="border-b border-[var(--hairline)] px-4 py-2">Balanced commercial PKI &amp; API signing</td>
              </tr>
              <tr>
                <td className="px-4 py-2 font-mono">ML-DSA-87</td>
                <td className="px-4 py-2 font-semibold text-[var(--accent-strong)]">Yes (Level 5 · CNSA 2.0)</td>
                <td className="px-4 py-2 font-mono">2,592 B</td>
                <td className="px-4 py-2 font-mono">4,627 B</td>
                <td className="px-4 py-2">NSA CNSA 2.0, CAs, software &amp; firmware signing</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* CLI & Code Examples */}
      <section className="mb-8">
        <h2 className="mb-4 text-xl font-semibold">Generate &amp; Sign Locally (OpenSSL 3.5+ &amp; Node.js)</h2>
        <div className="mb-6 space-y-3">
          <TerminalCommand
            command={`openssl genpkey -algorithm ${variant} -out ${fileStem}-private.pem`}
            description={`Generate ${variant} signing key locally (OpenSSL 3.5+)`}
          />
          <TerminalCommand
            command={`openssl pkey -in ${fileStem}-private.pem -pubout -out ${fileStem}-public.pem`}
            description="Extract SPKI public key (also verifies PEM downloaded above)"
          />
          <TerminalCommand
            command={`openssl pkeyutl -sign -inkey ${fileStem}-private.pem -rawin -in release.tar.gz -out release.sig`}
            description="Create a detached ML-DSA signature over an artifact"
          />
          <TerminalCommand
            command={`openssl pkeyutl -verify -pubin -inkey ${fileStem}-public.pem -rawin -in release.tar.gz -sigfile release.sig`}
            description="Verify the detached ML-DSA signature"
          />
        </div>

        <CodeBlock
          filename="mldsa.ts"
          code={`import { ml_dsa87 } from '@noble/post-quantum/ml-dsa.js'

const { publicKey, secretKey } = ml_dsa87.keygen()
const message = new TextEncoder().encode('artifact-sha256:9f86d08...')

const signature = ml_dsa87.sign(message, secretKey)
const valid = ml_dsa87.verify(signature, message, publicKey)
console.log({ valid, sigBytes: signature.length }) // 4627 bytes`}
        />
      </section>

      {/* Related tools */}
      <section className="mb-8">
        <h2 className="mb-4 text-xl font-semibold">Related Post-Quantum &amp; Signing Tools</h2>
        <div className="grid gap-4 md:grid-cols-4">
          <a href="/slh-dsa-key" className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-4 transition-colors hover:border-[var(--accent)]">
            <h3 className="mb-1 text-15 font-semibold text-[var(--accent-strong)]">SLH-DSA (FIPS 205) →</h3>
            <p className="text-13 text-[var(--muted)]">Conservative hash-only SPHINCS+ signatures (zero lattice risk).</p>
          </a>
          <a href="/ml-kem-key" className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-4 transition-colors hover:border-[var(--accent)]">
            <h3 className="mb-1 text-15 font-semibold text-[var(--accent-strong)]">ML-KEM Key Exchange →</h3>
            <p className="text-13 text-[var(--muted)]">FIPS 203 post-quantum key encapsulation (ML-KEM-512/768/1024).</p>
          </a>
          <a href="/xwing-key" className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-4 transition-colors hover:border-[var(--accent)]">
            <h3 className="mb-1 text-15 font-semibold text-[var(--accent-strong)]">X-Wing Hybrid KEM →</h3>
            <p className="text-13 text-[var(--muted)]">ML-KEM-768 + X25519 &amp; ML-KEM-1024 + P-384 hybrid keys.</p>
          </a>
          <a href="/guides/ml-kem-vs-ml-dsa-vs-slh-dsa" className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-4 transition-colors hover:border-[var(--accent)]">
            <h3 className="mb-1 text-15 font-semibold text-[var(--accent-strong)]">PQC Algorithm Comparison →</h3>
            <p className="text-13 text-[var(--muted)]">ML-KEM vs. ML-DSA vs. SLH-DSA vs. X-Wing wire budgets.</p>
          </a>
        </div>
      </section>

      {/* FAQ */}
      <section className="mb-8">
        <h2 className="mb-4 text-xl font-semibold">Frequently Asked Questions</h2>
        <div className="space-y-4">
          {[
            {
              q: 'When should I choose ML-DSA-87 vs. LMS/XMSS?',
              a: 'ML-DSA-87 (FIPS 204) is stateless—safe to use anywhere you previously used RSA or ECDSA/Ed25519 (TLS certs, API signing, software packages). Stateful hash-based signatures (LMS/XMSS) are specialized for firmware/root-of-trust signing where strict monotonic state tracking is guaranteed.',
            },
            {
              q: 'Why are ML-DSA signatures so much larger than Ed25519?',
              a: 'Lattice signatures carry polynomial vectors and hint bits rather than two 32-byte curve scalars. ML-DSA-87 signatures are 4,627 bytes vs. 64 bytes for Ed25519—still very fast to verify, so the main engineering check is ensuring HTTP headers, JWTs, certificate chains, and database columns can fit multi-kilobyte signatures.',
            },
            {
              q: 'Are short-lived RSA/ECDSA JWTs vulnerable to harvest-now, decrypt-later?',
              a: 'No—signatures provide authentication, not confidentiality. An adversary cannot retroactively forge a token that already expired. Focus PQC migration first on long-lived confidentiality (TLS/VPN/PGP) and long-lived trust roots (firmware, CAs, code-signing keys).',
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
