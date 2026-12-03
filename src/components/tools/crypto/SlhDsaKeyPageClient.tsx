import { useCallback, useEffect, useRef, useState } from 'react'
import {
  SLH_DSA_SPECS,
  generateSlhDsaKeyPair,
  signSlhDsaMessage,
  verifySlhDsaMessage,
  type GeneratedSlhDsaKeyPair,
  type SlhDsaVariant,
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
  { name: 'SLH-DSA Hash-Based Signing Key Generator', url: '/slh-dsa-key' },
]

const HOW_TO_STEPS = [
  {
    title: 'Choose hash family, security level, and -f vs. -s profile',
    body: 'Fast (-f) profiles sign quickly with larger signatures; small (-s) profiles cut signature size roughly in half at the cost of slower signing. All profiles share tiny 32–64 byte public keys.',
  },
  {
    title: 'Export RFC 9909 PEM or raw bytes',
    body: 'Download SPKI public and PKCS#8 private PEM files directly compatible with OpenSSL 3.5+—verified byte-for-byte with openssl pkey.',
  },
  {
    title: 'Test signing and verification locally',
    body: 'Sign a sample manifest below to see the real signing latency and signature size in your browser, then edit the text to watch FIPS 205 verification reject tampering.',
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

export default function SlhDsaKeyPageClient() {
  const [variant, setVariant] = useState<SlhDsaVariant>('SLH-DSA-SHA2-256f')
  const [format, setFormat] = useState<OutputFormat>('pem')
  const [keyPair, setKeyPair] = useState<GeneratedSlhDsaKeyPair | null>(null)
  const [generating, setGenerating] = useState(false)
  const [signing, setSigning] = useState(false)
  const [message, setMessage] = useState('Root CA firmware bundle v4.0 — signed with FIPS 205 SLH-DSA')
  const [signedState, setSignedState] = useState<{
    signature: Uint8Array
    signatureBase64: string
    elapsedMs: number
  } | null>(null)
  const [toastMessage, flash] = useToast()
  const requestId = useRef(0)

  const spec = SLH_DSA_SPECS[variant]

  const generate = useCallback(async (target: SlhDsaVariant): Promise<boolean> => {
    const id = ++requestId.current
    setGenerating(true)
    try {
      const next = await generateSlhDsaKeyPair(target)
      if (id !== requestId.current) return false
      setKeyPair(next)
      setSignedState(null)
      return true
    } catch (error) {
      console.error('Failed to generate SLH-DSA key pair:', error)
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
    if (!keyPair || signing) return
    setSigning(true)
    window.setTimeout(() => {
      try {
        const res = signSlhDsaMessage(keyPair.variant, message, keyPair.secretKey)
        setSignedState(res)
        flash(`Signed in ${res.elapsedMs} ms (${res.signature.length.toLocaleString()} B)`)
      } finally {
        setSigning(false)
      }
    }, 10)
  }, [keyPair, message, signing, flash])

  const isSignatureValid =
    keyPair && signedState
      ? verifySlhDsaMessage(keyPair.variant, signedState.signature, message, keyPair.publicKey)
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
      ? keyPair.privateKeyPem
      : format === 'base64'
        ? keyPair.secretKeyBase64
        : keyPair.secretKeyHex
    : ''

  return (
    <GeneratorLayout
      title="SLH-DSA Post-Quantum Hash-Based Signing Key Generator (FIPS 205)"
      description="Generate real NIST FIPS 205 SLH-DSA (formerly SPHINCS+) stateless hash-based post-quantum signing key pairs locally in your browser. Zero lattice assumptions, tiny 32–64 byte public keys, and RFC 9909 OpenSSL 3.5+ PEM export."
      breadcrumbItems={breadcrumbItems}
      howToSteps={HOW_TO_STEPS}
      howToHeading="How to use this SLH-DSA generator"
      storageCallout={
        <SecurityNotice type="info" title="Conservative hash-only security · Zero lattice assumptions">
          <p className="mb-2">
            Unlike <a href="/ml-dsa-key" className="font-semibold text-[var(--accent-strong)] hover:underline">ML-DSA</a>{' '}
            (lattice math), <strong>SLH-DSA (FIPS 205)</strong> relies <em>exclusively</em> on the security of SHA-2 or
            SHAKE256—making it NIST&apos;s conservative backup for long-lived root CAs, software signing, and firmware
            without the dangerous state-tracking requirements of LMS/XMSS. All keys are generated locally with{' '}
            <code>crypto.getRandomValues()</code> and export in RFC 9909 PEM format accepted by OpenSSL 3.5+.
          </p>
          <a href="/guides/ml-kem-vs-ml-dsa-vs-slh-dsa" className="font-semibold text-[var(--accent-strong)] hover:underline">
            Compare ML-KEM vs. ML-DSA vs. SLH-DSA vs. X-Wing →
          </a>
        </SecurityNotice>
      }
    >
      {/* Controls */}
      <GeneratorControls
        onGenerate={handleRegenerate}
        generateLabel={generating ? 'Generating…' : 'Generate SLH-DSA key pair'}
      >
        <ControlField
          label="Parameter Set"
          htmlFor="slhdsa-variant"
          type="select"
          value={variant}
          onChange={(value) => setVariant(value as SlhDsaVariant)}
          options={[
            { value: 'SLH-DSA-SHA2-256f', label: 'SLH-DSA-SHA2-256f (Level 5 · Fast)' },
            { value: 'SLH-DSA-SHA2-256s', label: 'SLH-DSA-SHA2-256s (Level 5 · Small)' },
            { value: 'SLH-DSA-SHAKE-256f', label: 'SLH-DSA-SHAKE-256f (Level 5 · SHA-3)' },
            { value: 'SLH-DSA-SHA2-192f', label: 'SLH-DSA-SHA2-192f (Level 3 · Fast)' },
            { value: 'SLH-DSA-SHA2-128f', label: 'SLH-DSA-SHA2-128f (Level 1 · Fast)' },
            { value: 'SLH-DSA-SHA2-128s', label: 'SLH-DSA-SHA2-128s (Level 1 · Smallest)' },
          ]}
        />
        <ControlField
          label="Output Format"
          htmlFor="slhdsa-format"
          type="select"
          value={format}
          onChange={(value) => setFormat(value as OutputFormat)}
          options={[
            { value: 'pem', label: 'PEM (RFC 9909 SPKI + PKCS#8)' },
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
            Generated SLH-DSA key pair
            <span className="badge badge-entropy">{variant}</span>
            <span className="badge badge-entropy">Hash-Only</span>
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
                  <strong className="font-mono text-[var(--foreground)]">{spec.publicKeyBytes} B</strong>
                </div>
                <div>
                  <span className="block text-[var(--muted)]">Private key</span>
                  <strong className="font-mono text-[var(--foreground)]">{spec.secretKeyBytes} B</strong>
                </div>
                <div>
                  <span className="block text-[var(--muted)]">Signature size</span>
                  <strong className="font-mono text-[var(--foreground)]">{spec.signatureBytes.toLocaleString()} B</strong>
                </div>
                <div>
                  <span className="block text-[var(--muted)]">Profile</span>
                  <strong className="font-mono text-[var(--foreground)]">
                    {spec.hashFamily} · {spec.profile}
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
                hint="Ultra-compact public key—smaller than RSA and comparable to Ed25519—ideal for embedding in ROM or hardware trust anchors."
                value={publicDisplay}
                downloadName={format === 'pem' ? `${fileStem}-public.pem` : `${fileStem}-public.${format}.txt`}
                onCopied={(label) => flash(`${label} copied`)}
                onDownloaded={(file) => flash(`Downloaded ${file}`)}
              />

              <KeyPanel
                label={format === 'pem' ? 'Private key (PKCS#8 PEM)' : `Private key (Raw ${format.toUpperCase()})`}
                badge={`${spec.secretKeyBytes} bytes`}
                hint="RFC 9909 PKCS#8 private key (SK.seed || SK.prf || PK.seed || PK.root). Accepted directly by OpenSSL 3.5+."
                value={privateDisplay}
                secret
                downloadName={format === 'pem' ? `${fileStem}-private.pem` : `${fileStem}-private.${format}.txt`}
                onCopied={(label) => flash(`${label} copied`)}
                onDownloaded={(file) => flash(`Downloaded ${file}`)}
              />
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
            <h2 className="text-15 font-semibold">Live SLH-DSA Sign &amp; Verify Playground</h2>
            <p className="text-13 text-[var(--muted)]">
              Sign a message locally to observe real hash-based signing latency and signature size ({spec.signatureBytes.toLocaleString()} B).
            </p>
          </div>
          <button
            type="button"
            onClick={handleSign}
            disabled={!keyPair || signing}
            className="min-h-10 rounded-[9px] border border-[var(--border-strong)] bg-[var(--background)] px-[15px] text-14 font-semibold text-[var(--foreground)] transition-colors hover:border-[var(--accent)] disabled:opacity-60"
          >
            {signing ? 'Signing…' : 'Sign Message'}
          </button>
        </div>

        <div className="space-y-4 p-4">
          <div>
            <label htmlFor="slhdsa-message" className="form-label mb-1.5 block">
              Message to sign / verify
            </label>
            <textarea
              id="slhdsa-message"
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
                    ? `✓ Valid ${variant} signature (signed in ${signedState.elapsedMs} ms)`
                    : '✗ Signature verification FAILED — message changed after signing'}
                </span>
                <span className="font-mono text-[var(--muted)]">
                  {signedState.signature.length.toLocaleString()} bytes ({(signedState.signature.length / 1024).toFixed(1)} KB)
                </span>
              </div>

              <div className="rounded-[10px] border border-[var(--hairline)] bg-[var(--surface)] p-3">
                <div className="mb-1 flex items-center justify-between">
                  <span className="font-semibold text-[var(--foreground)]">
                    Detached Signature (Base64 preview — copy exports full {signedState.signature.length.toLocaleString()} B signature)
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(signedState.signatureBase64)
                      flash('Full SLH-DSA signature copied')
                    }}
                    className="rounded-[6px] border border-[var(--border-strong)] px-2.5 py-0.5 text-12 font-semibold text-[var(--foreground)] hover:border-[var(--accent)]"
                  >
                    Copy
                  </button>
                </div>
                <pre className="max-h-28 overflow-auto whitespace-pre-wrap break-all font-mono text-12 text-[var(--muted)]">
                  {signedState.signatureBase64.slice(0, 640)}… ({signedState.signatureBase64.length.toLocaleString()} Base64 chars total)
                </pre>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Comparison Table */}
      <section className="mb-8">
        <h2 className="mb-4 text-xl font-semibold">SLH-DSA Parameter Sets vs. ML-DSA-87</h2>
        <div className="overflow-x-auto rounded-[12px] border border-[var(--border)]">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="bg-[var(--band)] text-left">
                <th className="border-b border-[var(--border)] px-4 py-2.5 font-semibold">Algorithm</th>
                <th className="border-b border-[var(--border)] px-4 py-2.5 font-semibold">Math Basis</th>
                <th className="border-b border-[var(--border)] px-4 py-2.5 font-semibold">Public Key</th>
                <th className="border-b border-[var(--border)] px-4 py-2.5 font-semibold">Signature</th>
                <th className="border-b border-[var(--border)] px-4 py-2.5 font-semibold">Best Fit</th>
              </tr>
            </thead>
            <tbody className="text-[var(--body)]">
              <tr>
                <td className="border-b border-[var(--hairline)] px-4 py-2 font-mono">ML-DSA-87</td>
                <td className="border-b border-[var(--hairline)] px-4 py-2">Module Lattice</td>
                <td className="border-b border-[var(--hairline)] px-4 py-2 font-mono">2,592 B</td>
                <td className="border-b border-[var(--hairline)] px-4 py-2 font-mono">4,627 B</td>
                <td className="border-b border-[var(--hairline)] px-4 py-2">General TLS/PKI &amp; CNSA 2.0 default</td>
              </tr>
              <tr className="bg-[var(--band)]">
                <td className="border-b border-[var(--hairline)] px-4 py-2 font-mono">SLH-DSA-SHA2-128s</td>
                <td className="border-b border-[var(--hairline)] px-4 py-2">Hash-only (SHA-2)</td>
                <td className="border-b border-[var(--hairline)] px-4 py-2 font-mono">32 B</td>
                <td className="border-b border-[var(--hairline)] px-4 py-2 font-mono">7,856 B</td>
                <td className="border-b border-[var(--hairline)] px-4 py-2">Smallest hash-only signature; offline roots</td>
              </tr>
              <tr>
                <td className="border-b border-[var(--hairline)] px-4 py-2 font-mono">SLH-DSA-SHA2-128f</td>
                <td className="border-b border-[var(--hairline)] px-4 py-2">Hash-only (SHA-2)</td>
                <td className="border-b border-[var(--hairline)] px-4 py-2 font-mono">32 B</td>
                <td className="border-b border-[var(--hairline)] px-4 py-2 font-mono">17,088 B</td>
                <td className="border-b border-[var(--hairline)] px-4 py-2">Fast signing with conservative hash security</td>
              </tr>
              <tr className="bg-[var(--band)]">
                <td className="border-b border-[var(--hairline)] px-4 py-2 font-mono">SLH-DSA-SHA2-256s</td>
                <td className="border-b border-[var(--hairline)] px-4 py-2">Hash-only (SHA-2)</td>
                <td className="border-b border-[var(--hairline)] px-4 py-2 font-mono">64 B</td>
                <td className="border-b border-[var(--hairline)] px-4 py-2 font-mono">29,792 B</td>
                <td className="border-b border-[var(--hairline)] px-4 py-2">Category 5 long-term archives &amp; firmware</td>
              </tr>
              <tr>
                <td className="px-4 py-2 font-mono">SLH-DSA-SHA2-256f</td>
                <td className="px-4 py-2">Hash-only (SHA-2)</td>
                <td className="px-4 py-2 font-mono">64 B</td>
                <td className="px-4 py-2 font-mono">49,856 B</td>
                <td className="px-4 py-2">Category 5 fast signing (CI/CD release signing)</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* OpenSSL 3.5+ & Code */}
      <section className="mb-8">
        <h2 className="mb-4 text-xl font-semibold">Generate &amp; Sign Locally (OpenSSL 3.5+ &amp; Node.js)</h2>
        <div className="mb-6 space-y-3">
          <TerminalCommand
            command={`openssl genpkey -algorithm ${variant} -out ${fileStem}-private.pem`}
            description={`Generate ${variant} private key locally (OpenSSL 3.5+)`}
          />
          <TerminalCommand
            command={`openssl pkey -in ${fileStem}-private.pem -pubout -out ${fileStem}-public.pem`}
            description="Extract SPKI public key (verifies downloaded PEM)"
          />
          <TerminalCommand
            command={`openssl pkeyutl -sign -inkey ${fileStem}-private.pem -rawin -in firmware.bin -out firmware.sig`}
            description="Sign a binary artifact with SLH-DSA"
          />
        </div>

        <CodeBlock
          filename="slhdsa.ts"
          code={`import { slh_dsa_sha2_256f } from '@noble/post-quantum/slh-dsa.js'

const { publicKey, secretKey } = slh_dsa_sha2_256f.keygen()
const manifest = new TextEncoder().encode('firmware-sha512:3c9909af...')

const sig = slh_dsa_sha2_256f.sign(manifest, secretKey)
const ok = slh_dsa_sha2_256f.verify(sig, manifest, publicKey)
console.log({ ok, pubBytes: publicKey.length, sigBytes: sig.length }) // 64 B pub, 49856 B sig`}
        />
      </section>

      {/* Related tools */}
      <section className="mb-8">
        <h2 className="mb-4 text-xl font-semibold">Related Post-Quantum Tools &amp; Guides</h2>
        <div className="grid gap-4 md:grid-cols-3">
          <a href="/ml-dsa-key" className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-4 transition-colors hover:border-[var(--accent)]">
            <h3 className="mb-1 text-15 font-semibold text-[var(--accent-strong)]">ML-DSA Signing Keys →</h3>
            <p className="text-13 text-[var(--muted)]">FIPS 204 lattice signatures (4.6 KB sigs · CNSA 2.0 default).</p>
          </a>
          <a href="/xwing-key" className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-4 transition-colors hover:border-[var(--accent)]">
            <h3 className="mb-1 text-15 font-semibold text-[var(--accent-strong)]">X-Wing Hybrid KEM →</h3>
            <p className="text-13 text-[var(--muted)]">ML-KEM-768 + X25519 defense-in-depth key exchange.</p>
          </a>
          <a href="/guides/ml-kem-vs-ml-dsa-vs-slh-dsa" className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-4 transition-colors hover:border-[var(--accent)]">
            <h3 className="mb-1 text-15 font-semibold text-[var(--accent-strong)]">PQC Algorithm Comparison →</h3>
            <p className="text-13 text-[var(--muted)]">When to pick ML-KEM, ML-DSA, SLH-DSA, or X-Wing.</p>
          </a>
        </div>
      </section>

      <Toast message={toastMessage} />
    </GeneratorLayout>
  )
}
