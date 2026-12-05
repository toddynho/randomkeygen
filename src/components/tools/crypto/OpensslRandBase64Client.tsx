import { useCallback, useEffect, useState } from 'react'
import { bytesToBase64, getSecureRandom } from '@/lib/crypto'
import {
  GeneratorLayout,
  GeneratorControls,
  ControlField,
  OutputDisplay,
  BulkGenerator,
  SecurityNotice,
  TerminalCommand,
  CodeBlock,
  Toast,
  useToast,
  useRegenerateHotkey,
} from '@/components/preact'

type Base64Variant = 'standard' | 'urlsafe'

const breadcrumbItems = [
  { name: 'Home', url: '/' },
  { name: 'Encryption Key Generators', url: '/encryption' },
  { name: 'Base64 Key Generator (openssl rand -base64)', url: '/openssl-rand-base64' },
]

function encodeBase64(bytes: Uint8Array, variant: Base64Variant): string {
  const std = bytesToBase64(bytes)
  if (variant === 'urlsafe') {
    return std.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '')
  }
  return std
}

export default function OpensslRandBase64Client() {
  const [byteLength, setByteLength] = useState<number>(32)
  const [variant, setVariant] = useState<Base64Variant>('standard')
  const [values, setValues] = useState<string[]>(() => Array.from({ length: 6 }, () => ''))
  const [toastMessage, flash] = useToast()

  const generateOne = useCallback(() => {
    return encodeBase64(getSecureRandom(byteLength), variant)
  }, [byteLength, variant])

  const generateAll = useCallback(() => {
    setValues(Array.from({ length: 6 }, () => generateOne()))
  }, [generateOne])

  const regenerateRow = useCallback(
    (index: number) => {
      setValues((current) => {
        const next = [...current]
        next[index] = generateOne()
        return next
      })
    },
    [generateOne]
  )

  useEffect(() => {
    generateAll()
  }, [generateAll])

  const handleGenerate = useCallback(() => {
    generateAll()
    flash('Generated new Base64 keys')
  }, [generateAll, flash])

  useRegenerateHotkey(handleGenerate)

  const bits = byteLength * 8
  const outputChars =
    variant === 'standard'
      ? Math.ceil(byteLength / 3) * 4
      : Math.ceil((byteLength * 4) / 3)

  return (
    <GeneratorLayout
      title="Base64 Key Generator (openssl rand -base64 32)"
      description="Generate the exact same cryptographically random Base64 key as openssl rand -base64 32 right in your browser. Supports 16, 24, 32, 48, and 64 random bytes in standard or URL-safe Base64."
      breadcrumbItems={breadcrumbItems}
      storageCallout={
        <SecurityNotice type="info" title="100% browser-local · Identical entropy to OpenSSL">
          <p className="mb-2">
            Every key is created locally from <code>crypto.getRandomValues(new Uint8Array({byteLength}))</code> and
            encoded directly to Base64—never sent over the network. A 32-byte Base64 key carries a full{' '}
            <strong>256 bits of entropy</strong> in just 44 characters (33% shorter than hex), ideal for{' '}
            <code>AUTH_SECRET</code>, <code>APP_KEY</code>, AES-256 keys, and JWT secrets.
          </p>
          <div className="flex flex-wrap gap-4">
            <a href="/openssl-rand-hex" className="font-semibold text-[var(--accent-strong)] hover:underline">
              Need hex? openssl rand -hex 32 →
            </a>
            <a href="/nextauth-secret" className="font-semibold text-[var(--accent-strong)] hover:underline">
              Auth.js / NextAuth AUTH_SECRET →
            </a>
          </div>
        </SecurityNotice>
      }
    >
      <GeneratorControls
        onGenerate={handleGenerate}
        generateLabel="Generate Base64 keys"
        readout={{
          bits,
          poolSize: 256,
          poolLabel: `${byteLength} random bytes → ${outputChars} chars`,
        }}
      >
        <ControlField
          label="Random Byte Length"
          htmlFor="b64-bytes"
          type="select"
          value={byteLength}
          onChange={(v) => setByteLength(Number(v))}
          options={[
            { value: 16, label: '16 bytes (128-bit · 24 chars)' },
            { value: 24, label: '24 bytes (192-bit · 32 chars)' },
            { value: 32, label: '32 bytes (256-bit · 44 chars · Recommended)' },
            { value: 48, label: '48 bytes (384-bit · 64 chars)' },
            { value: 64, label: '64 bytes (512-bit · 88 chars)' },
          ]}
        />
        <ControlField
          label="Base64 Alphabet"
          htmlFor="b64-variant"
          type="select"
          value={variant}
          onChange={(v) => setVariant(v as Base64Variant)}
          options={[
            { value: 'standard', label: 'Standard Base64 (+ / = · matches OpenSSL)' },
            { value: 'urlsafe', label: 'URL-Safe Base64URL (- _ · no padding)' },
          ]}
        />
      </GeneratorControls>

      <OutputDisplay
        values={values}
        noun="Base64 keys"
        getBits={() => bits}
        onRegenerate={regenerateRow}
        onRegenerateAll={handleGenerate}
      />

      <section className="mb-8">
        <BulkGenerator
          generateFn={generateOne}
          getBits={() => bits}
          label="Base64 keys"
          defaultCount={10}
          maxCount={100}
        />
      </section>

      <section className="mb-8">
        <h2 className="mb-4 text-xl font-semibold">Matching CLI Commands</h2>
        <div className="mb-6 space-y-3">
          <TerminalCommand
            command={`openssl rand -base64 ${byteLength}`}
            description={`OpenSSL CLI equivalent (${byteLength} random bytes → ${bits} bits)`}
          />
          <TerminalCommand
            command={`node -e "console.log(require('crypto').randomBytes(${byteLength}).toString('${variant === 'urlsafe' ? 'base64url' : 'base64'}'))"`}
            description="Node.js one-liner"
          />
          <TerminalCommand
            command={
              variant === 'urlsafe'
                ? `python3 -c "import secrets; print(secrets.token_urlsafe(${byteLength}))"`
                : `python3 -c "import base64, secrets; print(base64.b64encode(secrets.token_bytes(${byteLength})).decode())"`
            }
            description="Python 3 one-liner"
          />
        </div>

        <CodeBlock
          filename=".env.local"
          code={`# Drop-in 32-byte (256-bit) Base64 secrets
AUTH_SECRET="<paste-32-byte-base64-key>"
ENCRYPTION_KEY="<paste-32-byte-base64-key>"
JWT_SECRET="<paste-32-byte-base64-key>"`}
        />
      </section>

      <section className="mb-8">
        <h2 className="mb-4 text-xl font-semibold">Standard Base64 vs. URL-Safe Base64URL</h2>
        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-4">
            <h3 className="mb-1.5 text-15 font-semibold">Standard Base64 (RFC 4648 §4)</h3>
            <p className="text-14 leading-[1.6] text-[var(--muted)]">
              Uses <code>A-Z</code>, <code>a-z</code>, <code>0-9</code>, <code>+</code>, <code>/</code>, and{' '}
              <code>=</code> padding. Exact output of <code>openssl rand -base64 32</code>. Best for <code>.env</code>{' '}
              keys, Laravel <code>APP_KEY</code>, NextAuth, WireGuard PSKs, and Kubernetes Secrets.
            </p>
          </div>
          <div className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-4">
            <h3 className="mb-1.5 text-15 font-semibold">Base64URL (RFC 4648 §5)</h3>
            <p className="text-14 leading-[1.6] text-[var(--muted)]">
              Replaces <code>+</code> and <code>/</code> with <code>-</code> and <code>_</code> and strips{' '}
              <code>=</code> padding. Safe inside query strings, URL paths, HTTP headers, and cookies without percent-encoding.
            </p>
          </div>
        </div>
      </section>

      <section className="mb-8">
        <h2 className="mb-4 text-xl font-semibold">Related Generators</h2>
        <div className="grid gap-4 md:grid-cols-3">
          <a href="/openssl-rand-hex" className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-4 transition-colors hover:border-[var(--accent)]">
            <h3 className="mb-1 text-15 font-semibold text-[var(--accent-strong)]">openssl rand -hex 32 →</h3>
            <p className="text-13 text-[var(--muted)]">Random 16/32/64-byte hexadecimal keys + OpenSSL CLI.</p>
          </a>
          <a href="/random-hex" className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-4 transition-colors hover:border-[var(--accent)]">
            <h3 className="mb-1 text-15 font-semibold text-[var(--accent-strong)]">Random Hex Generator →</h3>
            <p className="text-13 text-[var(--muted)]">Custom-length hex strings with 0x, colon, or uppercase modes.</p>
          </a>
          <a href="/random-token" className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-4 transition-colors hover:border-[var(--accent)]">
            <h3 className="mb-1 text-15 font-semibold text-[var(--accent-strong)]">Random Token Generator →</h3>
            <p className="text-13 text-[var(--muted)]">Opaque bearer, CSRF, and email verification tokens.</p>
          </a>
        </div>
      </section>

      <Toast message={toastMessage} />
    </GeneratorLayout>
  )
}
