import { useCallback, useEffect, useState } from 'react'
import { ALPHANUMERIC, bytesToBase64, bytesToHex, generateString, getSecureRandom } from '@/lib/crypto'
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

type TokenPreset = 'bearer' | 'csrf' | 'reset' | 'session' | 'custom'
type TokenEncoding = 'base64url' | 'hex' | 'alphanumeric' | 'base64'

const PRESETS: Record<
  Exclude<TokenPreset, 'custom'>,
  { label: string; bytes: number; encoding: TokenEncoding; prefix: string; hint: string }
> = {
  bearer: {
    label: 'Opaque Bearer / Auth Token (256-bit Base64URL)',
    bytes: 32,
    encoding: 'base64url',
    prefix: 'tok_',
    hint: 'High-entropy opaque bearer token safe for Authorization headers; store only its SHA-256 hash in your database.',
  },
  csrf: {
    label: 'CSRF / Anti-Forgery Token (256-bit Hex)',
    bytes: 32,
    encoding: 'hex',
    prefix: '',
    hint: 'Per-session or per-request 64-char hex synchronizer token to prevent Cross-Site Request Forgery.',
  },
  reset: {
    label: 'Email Verification / Password Reset Token (256-bit URL-Safe)',
    bytes: 32,
    encoding: 'base64url',
    prefix: '',
    hint: 'URL-safe 43-char token with zero +, /, or = escaping issues in email confirmation and reset links.',
  },
  session: {
    label: 'Session ID Cookie Token (256-bit Base64URL)',
    bytes: 32,
    encoding: 'base64url',
    prefix: 'sid_',
    hint: 'Compact server-side session identifier that easily fits inside HttpOnly/Secure/SameSite cookies.',
  },
}

const breadcrumbItems = [
  { name: 'Home', url: '/' },
  { name: 'Developer Generators', url: '/developer' },
  { name: 'Random Token Generator', url: '/random-token' },
]

function toBase64Url(bytes: Uint8Array): string {
  return bytesToBase64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '')
}

export default function RandomTokenPageClient() {
  const [preset, setPreset] = useState<TokenPreset>('bearer')
  const [byteLength, setByteLength] = useState<number>(32)
  const [encoding, setEncoding] = useState<TokenEncoding>('base64url')
  const [prefix, setPrefix] = useState<string>('tok_')
  const [values, setValues] = useState<string[]>(() => Array.from({ length: 6 }, () => ''))
  const [toastMessage, flash] = useToast()

  const applyPreset = (next: TokenPreset) => {
    setPreset(next)
    if (next !== 'custom') {
      setByteLength(PRESETS[next].bytes)
      setEncoding(PRESETS[next].encoding)
      setPrefix(PRESETS[next].prefix)
    }
  }

  const generateOne = useCallback(() => {
    const cleanPrefix = prefix.trim()
    if (encoding === 'alphanumeric') {
      // Match equivalent entropy in alphanumeric characters (~5.95 bits/char)
      const chars = Math.ceil((byteLength * 8) / Math.log2(ALPHANUMERIC.length))
      return `${cleanPrefix}${generateString(chars, ALPHANUMERIC)}`
    }
    const raw = getSecureRandom(byteLength)
    const body =
      encoding === 'hex'
        ? bytesToHex(raw)
        : encoding === 'base64'
          ? bytesToBase64(raw)
          : toBase64Url(raw)
    return `${cleanPrefix}${body}`
  }, [byteLength, encoding, prefix])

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
    flash('Generated new random tokens')
  }, [generateAll, flash])

  useRegenerateHotkey(handleGenerate)

  const bits = byteLength * 8

  return (
    <GeneratorLayout
      title="Random Token Generator"
      description="Generate cryptographically secure opaque auth tokens, Bearer tokens, CSRF tokens, session IDs, and URL-safe verification tokens locally in your browser using the Web Crypto API."
      breadcrumbItems={breadcrumbItems}
      storageCallout={
        <SecurityNotice type="info" title="Best practice: store a SHA-256 hash of every auth token">
          <p className="mb-2">
            Treat opaque auth, bearer, and password-reset tokens like passwords in your database: show the raw token to
            the user once, and store <code>SHA-256(token)</code> server-side (high-entropy 256-bit random tokens do not
            need slow KDFs like bcrypt—fast SHA-256 lookup is safe and prevents database leaks from exposing active
            sessions).
          </p>
          <div className="flex flex-wrap gap-4">
            <a href="/api-key" className="font-semibold text-[var(--accent-strong)] hover:underline">
              Prefixed API Key Generator →
            </a>
            <a href="/jwt-secret" className="font-semibold text-[var(--accent-strong)] hover:underline">
              JWT Signing Secret →
            </a>
            <a href="/oauth-token" className="font-semibold text-[var(--accent-strong)] hover:underline">
              OAuth 2.0 Credentials →
            </a>
          </div>
        </SecurityNotice>
      }
    >
      <GeneratorControls
        onGenerate={handleGenerate}
        generateLabel="Generate tokens"
        readout={{
          bits,
          poolSize: encoding === 'alphanumeric' ? 62 : 256,
          poolLabel: `${byteLength} random bytes (${encoding})`,
        }}
      >
        <ControlField
          label="Token Preset"
          htmlFor="token-preset"
          type="select"
          value={preset}
          onChange={(v) => applyPreset(v as TokenPreset)}
          options={[
            { value: 'bearer', label: PRESETS.bearer.label },
            { value: 'csrf', label: PRESETS.csrf.label },
            { value: 'reset', label: PRESETS.reset.label },
            { value: 'session', label: PRESETS.session.label },
            { value: 'custom', label: 'Custom token settings' },
          ]}
        />
        <ControlField
          label="Entropy Size"
          htmlFor="token-bytes"
          type="select"
          value={byteLength}
          onChange={(v) => {
            setPreset('custom')
            setByteLength(Number(v))
          }}
          options={[
            { value: 16, label: '16 bytes (128-bit · minimum)' },
            { value: 24, label: '24 bytes (192-bit)' },
            { value: 32, label: '32 bytes (256-bit · recommended)' },
            { value: 48, label: '48 bytes (384-bit)' },
            { value: 64, label: '64 bytes (512-bit)' },
          ]}
        />
        <ControlField
          label="Encoding"
          htmlFor="token-encoding"
          type="select"
          value={encoding}
          onChange={(v) => {
            setPreset('custom')
            setEncoding(v as TokenEncoding)
          }}
          options={[
            { value: 'base64url', label: 'Base64URL (URL-safe, no padding)' },
            { value: 'hex', label: 'Hexadecimal (0–9, a–f)' },
            { value: 'alphanumeric', label: 'Alphanumeric (A–Z, a–z, 0–9)' },
            { value: 'base64', label: 'Standard Base64 (+ / =)' },
          ]}
        />
        <div>
          <label htmlFor="token-prefix" className="form-label">
            Optional Prefix
          </label>
          <input
            id="token-prefix"
            type="text"
            value={prefix}
            onInput={(e) => {
              setPreset('custom')
              setPrefix((e.currentTarget as HTMLInputElement).value)
            }}
            placeholder="e.g. tok_, sid_, pat_"
            className="form-select font-mono"
          />
        </div>
        {preset !== 'custom' && (
          <p className="w-full text-13 leading-relaxed text-[var(--muted)]">{PRESETS[preset].hint}</p>
        )}
      </GeneratorControls>

      <OutputDisplay
        values={values}
        noun="random tokens"
        getBits={() => bits}
        onRegenerate={regenerateRow}
        onRegenerateAll={handleGenerate}
      />

      <section className="mb-8">
        <BulkGenerator
          generateFn={generateOne}
          getBits={() => bits}
          label="random tokens"
          defaultCount={15}
          maxCount={100}
        />
      </section>

      <section className="mb-8">
        <h2 className="mb-4 text-xl font-semibold">Generate Cryptographic Tokens in Your Backend</h2>
        <div className="mb-6 space-y-3">
          <TerminalCommand
            command={`python3 -c "import secrets; print(secrets.token_urlsafe(${byteLength}))"`}
            description={`Python stdlib URL-safe token (${bits} bits)`}
          />
          <TerminalCommand
            command={`node -e "console.log(require('crypto').randomBytes(${byteLength}).toString('base64url'))"`}
            description={`Node.js URL-safe token (${bits} bits)`}
          />
        </div>
        <CodeBlock
          filename="token-store.ts"
          code={`import { randomBytes, createHash, timingSafeEqual } from 'node:crypto'

export function issueOpaqueToken(prefix = 'tok_') {
  const token = prefix + randomBytes(32).toString('base64url')
  const tokenHash = createHash('sha256').update(token).digest('hex')
  // Return \`token\` to the client ONCE; persist only \`tokenHash\` + expiresAt in DB
  return { token, tokenHash }
}

export function verifyOpaqueToken(presented: string, storedHashHex: string): boolean {
  const candidate = createHash('sha256').update(presented).digest()
  const expected = Buffer.from(storedHashHex, 'hex')
  return candidate.length === expected.length && timingSafeEqual(candidate, expected)
}`}
        />
      </section>

      <section className="mb-8">
        <h2 className="mb-4 text-xl font-semibold">Related Auth &amp; Token Tools</h2>
        <div className="grid gap-4 md:grid-cols-3">
          <a href="/api-key" className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-4 transition-colors hover:border-[var(--accent)]">
            <h3 className="mb-1 text-15 font-semibold text-[var(--accent-strong)]">API Key Generator →</h3>
            <p className="text-13 text-[var(--muted)]">Production sk_live_ / pk_test_ prefixed API credentials.</p>
          </a>
          <a href="/oauth-token" className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-4 transition-colors hover:border-[var(--accent)]">
            <h3 className="mb-1 text-15 font-semibold text-[var(--accent-strong)]">OAuth 2.0 Tokens →</h3>
            <p className="text-13 text-[var(--muted)]">Client IDs, client secrets, access &amp; refresh tokens.</p>
          </a>
          <a href="/jwt-generator" className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-4 transition-colors hover:border-[var(--accent)]">
            <h3 className="mb-1 text-15 font-semibold text-[var(--accent-strong)]">JWT Token Generator →</h3>
            <p className="text-13 text-[var(--muted)]">Encode, sign, and verify HS256/RS256 JSON Web Tokens.</p>
          </a>
        </div>
      </section>

      <Toast message={toastMessage} />
    </GeneratorLayout>
  )
}
