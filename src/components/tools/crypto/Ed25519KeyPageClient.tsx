import { useCallback, useEffect, useState } from 'react'
import {
  generateEd25519KeyPair,
  signEd25519Message,
  verifyEd25519Message,
  type GeneratedEd25519KeyPair,
} from '@/lib/ed25519'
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

type EdFormat = 'pem' | 'jwk' | 'openssh' | 'hex' | 'base64'

const breadcrumbItems = [
  { name: 'Home', url: '/' },
  { name: 'Encryption Key Generators', url: '/encryption' },
  { name: 'Ed25519 Key Generator', url: '/ed25519-key' },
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

export default function Ed25519KeyPageClient() {
  const [format, setFormat] = useState<EdFormat>('pem')
  const [keyPair, setKeyPair] = useState<GeneratedEd25519KeyPair | null>(null)
  const [message, setMessage] = useState('{"sub":"user_42","scope":"read:keys"}')
  const [signed, setSigned] = useState<{ signature: Uint8Array; signatureBase64: string; signatureHex: string } | null>(null)
  const [toastMessage, flash] = useToast()

  const generate = useCallback(async () => {
    const next = await generateEd25519KeyPair()
    setKeyPair(next)
    setSigned(null)
  }, [])

  useEffect(() => {
    generate()
  }, [generate])

  const handleRegenerate = useCallback(async () => {
    await generate()
    flash('Generated new Ed25519 key pair')
  }, [generate, flash])

  useRegenerateHotkey(handleRegenerate)

  const handleSign = useCallback(() => {
    if (!keyPair) return
    const res = signEd25519Message(message, keyPair.privateSeed)
    setSigned(res)
    flash('Signed message (64-byte Ed25519 signature)')
  }, [keyPair, message, flash])

  const isValid =
    keyPair && signed ? verifyEd25519Message(signed.signature, message, keyPair.publicKey) : null

  const publicDisplay = keyPair
    ? format === 'pem'
      ? keyPair.publicKeyPem
      : format === 'jwk'
        ? keyPair.publicJwk
        : format === 'openssh'
          ? keyPair.openSshPublicKey
          : format === 'hex'
            ? keyPair.publicKeyHex
            : keyPair.publicKeyBase64
    : ''

  const privateDisplay = keyPair
    ? format === 'jwk'
      ? keyPair.privateJwk
      : format === 'hex'
        ? keyPair.privateSeedHex
        : format === 'base64'
          ? keyPair.privateSeedBase64
          : keyPair.privateKeyPem
    : ''

  return (
    <GeneratorLayout
      title="Ed25519 Key Pair Generator (PEM, JWK, OpenSSH & Raw)"
      description="Generate real Ed25519 (RFC 8032) public and private key pairs locally in your browser. Export as OpenSSL PEM (RFC 8410), EdDSA JWK (RFC 8037), OpenSSH, or raw 32-byte Hex/Base64."
      breadcrumbItems={breadcrumbItems}
      storageCallout={
        <SecurityNotice type="warning" title="Classical elliptic-curve note & post-quantum roadmap">
          <p className="mb-2">
            Ed25519 is fast, deterministic, and widely required today for SSH, Git commit signing, JWT{' '}
            <code>EdDSA</code>, and libsodium. However, like all 256-bit elliptic curves, it is a{' '}
            <strong>classical</strong> signature scheme—not quantum-resistant. For long-lived roots of trust or NSA CNSA
            2.0 compliance, use{' '}
            <a href="/ml-dsa-key" className="font-semibold text-[var(--accent-strong)] hover:underline">
              ML-DSA-87 (FIPS 204)
            </a>{' '}
            or{' '}
            <a href="/slh-dsa-key" className="font-semibold text-[var(--accent-strong)] hover:underline">
              SLH-DSA (FIPS 205)
            </a>.
          </p>
        </SecurityNotice>
      }
    >
      <GeneratorControls
        onGenerate={handleRegenerate}
        generateLabel="Generate Ed25519 key pair"
      >
        <ControlField
          label="Export Format"
          htmlFor="ed25519-format"
          type="select"
          value={format}
          onChange={(v) => setFormat(v as EdFormat)}
          options={[
            { value: 'pem', label: 'PEM (RFC 8410 SPKI + PKCS#8 · OpenSSL/Node/Go)' },
            { value: 'jwk', label: 'JWK (RFC 8037 OKP · JWT EdDSA)' },
            { value: 'openssh', label: 'OpenSSH (.pub + PKCS#8 PEM)' },
            { value: 'hex', label: 'Raw 32-byte Hex (libsodium / TweetNaCl)' },
            { value: 'base64', label: 'Raw 32-byte Base64' },
          ]}
        />
        <div>
          <span className="form-label">Specs &amp; Sizes</span>
          <p className="pt-2 font-mono text-13 text-[var(--muted)]">
            RFC 8032 · 32 B pub · 32 B seed · 64 B sig
          </p>
        </div>
      </GeneratorControls>

      <section className="mb-6 overflow-hidden card shadow-[var(--shadow-sm)]">
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-[var(--hairline)] px-[18px] py-[13px]">
          <h2 className="flex flex-wrap items-center gap-2.5 text-15 font-semibold">
            Generated Ed25519 key pair
            <span className="badge badge-entropy">Ed25519 · 256-bit</span>
          </h2>
          <button
            type="button"
            onClick={handleRegenerate}
            className="min-h-10 rounded-[9px] border border-[var(--border-strong)] bg-[var(--background)] px-[15px] text-14 font-semibold text-[var(--foreground)] transition-colors hover:border-[var(--accent)]"
          >
            ↻ Regenerate
          </button>
        </div>

        <div className="space-y-4 p-4">
          {keyPair && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-[var(--hairline)] bg-[var(--surface)] px-3.5 py-2.5 text-13">
                <span className="text-[var(--muted)]">OpenSSH Fingerprint</span>
                <code className="break-all font-mono text-[var(--foreground)]">{keyPair.sshFingerprint}</code>
              </div>

              <KeyPanel
                label={`Public key (${format.toUpperCase()})`}
                badge="32 bytes raw"
                hint="Safe to publish in JWKS endpoints, GitHub/SSH authorized_keys, or signature verification configs."
                value={publicDisplay}
                downloadName={
                  format === 'pem'
                    ? 'ed25519-public.pem'
                    : format === 'jwk'
                      ? 'ed25519-public.jwk.json'
                      : format === 'openssh'
                        ? 'id_ed25519.pub'
                        : `ed25519-public.${format}.txt`
                }
                onCopied={(label) => flash(`${label} copied`)}
                onDownloaded={(file) => flash(`Downloaded ${file}`)}
              />

              <KeyPanel
                label={format === 'openssh' ? 'Private key (PKCS#8 PEM)' : `Private key (${format.toUpperCase()})`}
                badge="32-byte seed"
                hint="Never commit to Git or transmit over the network. Directly compatible with OpenSSL, Node.js crypto, and Go."
                value={privateDisplay}
                secret
                downloadName={
                  format === 'jwk'
                    ? 'ed25519-private.jwk.json'
                    : format === 'hex' || format === 'base64'
                      ? `ed25519-seed.${format}.txt`
                      : 'ed25519-private.pem'
                }
                onCopied={(label) => flash(`${label} copied`)}
                onDownloaded={(file) => flash(`Downloaded ${file}`)}
              />
            </>
          )}
        </div>
      </section>

      <section className="mb-8 overflow-hidden card shadow-[var(--shadow-sm)]">
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-[var(--hairline)] px-[18px] py-[13px]">
          <div>
            <h2 className="text-15 font-semibold">Live Ed25519 Sign &amp; Verify Test</h2>
            <p className="text-13 text-[var(--muted)]">
              Ed25519 produces deterministic 64-byte signatures without needing a per-signature nonce.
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
          <textarea
            aria-label="Message to sign with Ed25519"
            rows={2}
            value={message}
            onInput={(e) => setMessage((e.currentTarget as HTMLTextAreaElement).value)}
            className="w-full rounded-[10px] border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5 font-mono text-13 text-[var(--foreground)] focus:border-[var(--accent)] focus:outline-none"
          />
          {signed && (
            <div className="space-y-2 text-13">
              <div
                className={`rounded-[10px] border px-3.5 py-2.5 font-semibold ${
                  isValid
                    ? 'border-[var(--border)] bg-[var(--band)] text-[var(--foreground)]'
                    : 'border-[color-mix(in_srgb,var(--border)_60%,var(--destructive))] bg-[color-mix(in_srgb,var(--background)_95%,var(--destructive))] text-[var(--destructive)]'
                }`}
              >
                {isValid ? '✓ Valid 64-byte Ed25519 signature' : '✗ Verification FAILED — message was modified'}
              </div>
              <pre className="overflow-auto whitespace-pre-wrap break-all rounded-[10px] border border-[var(--hairline)] bg-[var(--surface)] p-3 font-mono text-12 text-[var(--muted)]">
                {signed.signatureBase64}
              </pre>
            </div>
          )}
        </div>
      </section>

      <section className="mb-8">
        <h2 className="mb-4 text-xl font-semibold">Generate Locally with OpenSSL &amp; SSH</h2>
        <div className="mb-6 space-y-3">
          <TerminalCommand
            command="openssl genpkey -algorithm ED25519 -out ed25519-private.pem"
            description="Generate Ed25519 PKCS#8 private key (OpenSSL)"
          />
          <TerminalCommand
            command="openssl pkey -in ed25519-private.pem -pubout -out ed25519-public.pem"
            description="Extract SPKI public key"
          />
          <TerminalCommand
            command='ssh-keygen -t ed25519 -C "you@example.com"'
            description="Generate OpenSSH Ed25519 key pair with passphrase"
          />
        </div>
        <CodeBlock
          filename="eddsa-jwt.ts (jose)"
          code={`import { importPKCS8, SignJWT } from 'jose'

const privateKey = await importPKCS8(process.env.ED25519_PRIVATE_PEM!, 'EdDSA')
const jwt = await new SignJWT({ sub: 'user_42' })
  .setProtectedHeader({ alg: 'EdDSA' })
  .setIssuedAt()
  .setExpirationTime('15m')
  .sign(privateKey)`}
        />
      </section>

      <section className="mb-8">
        <h2 className="mb-4 text-xl font-semibold">Related Signing &amp; Post-Quantum Tools</h2>
        <div className="grid gap-4 md:grid-cols-3">
          <a href="/ssh-key" className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-4 transition-colors hover:border-[var(--accent)]">
            <h3 className="mb-1 text-15 font-semibold text-[var(--accent-strong)]">SSH Key Generator →</h3>
            <p className="text-13 text-[var(--muted)]">Full OpenSSH setup, ~/.ssh/config builder, and GitHub steps.</p>
          </a>
          <a href="/ml-dsa-key" className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-4 transition-colors hover:border-[var(--accent)]">
            <h3 className="mb-1 text-15 font-semibold text-[var(--accent-strong)]">ML-DSA (Post-Quantum) →</h3>
            <p className="text-13 text-[var(--muted)]">NIST FIPS 204 CNSA 2.0 post-quantum replacement for Ed25519.</p>
          </a>
          <a href="/rsa-key" className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-4 transition-colors hover:border-[var(--accent)]">
            <h3 className="mb-1 text-15 font-semibold text-[var(--accent-strong)]">RSA Key Generator →</h3>
            <p className="text-13 text-[var(--muted)]">3072-bit &amp; 4096-bit classical RSA PEM key pairs.</p>
          </a>
        </div>
      </section>

      <Toast message={toastMessage} />
    </GeneratorLayout>
  )
}
