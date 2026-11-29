import { useCallback, useEffect, useState } from 'react'
import { GeneratorLayout, SecurityNotice, RelatedContent } from '@/components/preact'
import {
  generateRsaKeyPair,
  inspectJwt,
  randomHmacSecret,
  signJwt,
  verifyJwt,
  type JwtAlg,
  type VerifyResult,
} from '@/lib/jwt-codec'

export const jwtFaqs = [
  {
    q: 'What does this JWT token generator sign?',
    a: 'It signs the compact JSON of the header and payload you edit. HS256, HS384, and HS512 use the HMAC secret as UTF-8 text, the same default as jsonwebtoken when the secret is a string. RS256 signs with a PKCS#8 RSA private key generated in the browser or one you paste. The alg field in the signed token is taken from the algorithm control.',
  },
  {
    q: 'Can I verify an existing token?',
    a: 'Yes. Paste a token to inspect the header and payload without a key. Add the HMAC secret, or the RS256 public key (a PUBLIC KEY PEM), to check the signature. The none algorithm is rejected. ES256 and other algorithms are shown but not verified.',
  },
  {
    q: 'Do secrets leave the browser?',
    a: 'No. Signing, key generation, decoding, and verification use the Web Crypto API on this page. The HMAC secret and RSA private key are not uploaded. This is a development and testing tool: do not paste a production private key into a machine you do not trust.',
  },
  {
    q: 'Why is ES256 missing?',
    a: 'HS256 and RS256 cover the two algorithms most local tests need, and both run entirely in Web Crypto. ES256 (ECDSA P-256) is not signed or verified on this page. Generate an HMAC secret on the JWT secret generator if you only need key material for your own library.',
  },
] as const

const jwtRelated = {
  tools: [
    { href: '/jwt-secret', label: 'JWT secret generator', description: 'HMAC signing keys for HS256, HS384, and HS512' },
    { href: '/hmac-key', label: 'HMAC key generator', description: 'Secrets for HMAC-SHA256 and longer hashes' },
    { href: '/api-key', label: 'API key generator', description: 'Prefixed tokens for services that are not JWTs' },
    { href: '/rsa-key', label: 'RSA key pairs', description: 'Public and private keys for other RSA uses' },
  ],
  guides: [
    { href: '/guides/jwt-token-generator-guide', title: 'JWT token generator guide' },
    { href: '/guides/jwt-security', title: 'JWT security best practices' },
    { href: '/guides/jwt-token-validation', title: 'JWT token validation' },
    { href: '/guides/common-jwt-mistakes', title: 'Common JWT mistakes' },
  ],
}

const ALGS: { value: JwtAlg; label: string }[] = [
  { value: 'HS256', label: 'HS256 (HMAC-SHA256)' },
  { value: 'HS384', label: 'HS384 (HMAC-SHA384)' },
  { value: 'HS512', label: 'HS512 (HMAC-SHA512)' },
  { value: 'RS256', label: 'RS256 (RSA-SHA256)' },
]

function defaultPayload(): string {
  const now = Math.floor(Date.now() / 1000)
  return JSON.stringify(
    { sub: 'user-123', name: 'Ada Lovelace', iat: now, exp: now + 3600 },
    null,
    2,
  )
}

function syncHeaderAlg(headerText: string, alg: JwtAlg): string {
  try {
    const parsed = JSON.parse(headerText)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return headerText
    if (parsed.alg === alg) return headerText
    return JSON.stringify({ ...parsed, alg }, null, 2)
  } catch {
    return headerText
  }
}

interface JwtGeneratorClientProps {
  breadcrumbItems: Array<{ name: string; url: string }>
  schema?: Record<string, unknown>[]
}

export default function JwtGeneratorClient({ breadcrumbItems, schema }: JwtGeneratorClientProps) {
  const [alg, setAlg] = useState<JwtAlg>('HS256')
  const [headerText, setHeaderText] = useState(JSON.stringify({ alg: 'HS256', typ: 'JWT' }, null, 2))
  const [payloadText, setPayloadText] = useState(defaultPayload)
  const [secret, setSecret] = useState('')
  const [privateKeyPem, setPrivateKeyPem] = useState('')
  const [publicKeyPem, setPublicKeyPem] = useState('')
  const [token, setToken] = useState('')
  const [encodeError, setEncodeError] = useState('')
  const [pastedToken, setPastedToken] = useState('')
  const [verify, setVerify] = useState<VerifyResult | null>(null)
  const [copied, setCopied] = useState<string | null>(null)
  const [generatingKey, setGeneratingKey] = useState(false)

  const isRsa = alg === 'RS256'

  const onAlg = (next: JwtAlg) => {
    setAlg(next)
    setHeaderText((current) => syncHeaderAlg(current, next))
  }

  const copy = useCallback(async (value: string, id: string) => {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(id)
      window.setTimeout(() => setCopied((current) => (current === id ? null : current)), 1400)
    } catch {
      setCopied(null)
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    const keyMaterial = isRsa ? privateKeyPem : secret
    signJwt(headerText, payloadText, alg, keyMaterial)
      .then((signed) => {
        if (!cancelled) {
          setToken(signed)
          setEncodeError('')
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setToken('')
          setEncodeError(error instanceof Error ? error.message : 'Could not sign the token.')
        }
      })
    return () => {
      cancelled = true
    }
  }, [alg, headerText, payloadText, secret, privateKeyPem, isRsa])

  useEffect(() => {
    let cancelled = false
    if (!pastedToken.trim()) {
      setVerify(null)
      return
    }
    let keyMaterial = ''
    try {
      const algInToken = inspectJwt(pastedToken).algorithm
      keyMaterial = algInToken === 'RS256' ? publicKeyPem : secret
    } catch {
      keyMaterial = secret
    }
    verifyJwt(pastedToken, keyMaterial).then((result) => {
      if (!cancelled) setVerify(result)
    })
    return () => {
      cancelled = true
    }
  }, [pastedToken, secret, publicKeyPem])

  const generateSecret = () => setSecret(randomHmacSecret())

  const generateKeys = async () => {
    setGeneratingKey(true)
    try {
      const pair = await generateRsaKeyPair()
      setPrivateKeyPem(pair.privateKeyPem)
      setPublicKeyPem(pair.publicKeyPem)
    } finally {
      setGeneratingKey(false)
    }
  }

  let inspected: ReturnType<typeof inspectJwt> | null = null
  let inspectError = ''
  if (pastedToken.trim()) {
    try {
      inspected = inspectJwt(pastedToken)
    } catch (error) {
      inspectError = error instanceof Error ? error.message : 'Invalid JWT.'
    }
  }

  return (
    <GeneratorLayout
      title="JWT Token Generator"
      description="Encode a JSON Web Token from an editable header and payload, or paste one to inspect and verify it. HS256, HS384, HS512, and RS256 run in your browser. For development and testing — the secret and private key stay on this device."
      breadcrumbItems={breadcrumbItems}
      schema={schema}
    >
      <SecurityNotice type="warning" title="Local development tool">
        <p>
          Signing and verification happen in this browser with the Web Crypto API. Nothing is uploaded.
          Do not paste a production private key, and do not put secrets in the payload — a JWT is signed, not encrypted.
          Need only the HMAC key? Use the{' '}
          <a href="/jwt-secret" className="font-semibold text-[var(--accent-strong)] hover:underline">
            JWT secret generator
          </a>.
        </p>
      </SecurityNotice>

      <section className="mt-6 mb-8">
        <h2 className="mb-4 text-xl font-semibold">Encode</h2>
        <div className="control-panel mb-4 p-5 md:p-6">
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label className="form-label" htmlFor="jwt-alg">Algorithm</label>
              <select
                id="jwt-alg"
                className="form-select w-full"
                value={alg}
                onChange={(e) => onAlg(e.currentTarget.value as JwtAlg)}
              >
                {ALGS.map((option) => (
                  <option key={option.value} value={option.value}>{option.label}</option>
                ))}
              </select>
              <p className="mt-1 text-xs text-[var(--muted)]">
                The <code className="font-mono">alg</code> field is set from this control when the token is signed.
                ES256 is not signed here.
              </p>
            </div>
            {isRsa ? (
              <div className="flex items-end">
                <button type="button" onClick={generateKeys} className="btn btn-primary" disabled={generatingKey}>
                  {generatingKey ? 'Generating RSA key…' : 'Generate RSA key pair'}
                </button>
              </div>
            ) : (
              <div className="flex items-end">
                <button type="button" onClick={generateSecret} className="btn btn-primary">
                  Generate HMAC secret
                </button>
              </div>
            )}
          </div>

          {isRsa ? (
            <div className="mt-4 grid gap-4">
              <KeyField
                id="jwt-private"
                label="RSA private key (PKCS#8 PEM)"
                value={privateKeyPem}
                onChange={setPrivateKeyPem}
                onCopy={() => copy(privateKeyPem, 'private')}
                copied={copied === 'private'}
                rows={6}
              />
              <KeyField
                id="jwt-public"
                label="RSA public key (SPKI PEM) — used to verify"
                value={publicKeyPem}
                onChange={setPublicKeyPem}
                onCopy={() => copy(publicKeyPem, 'public')}
                copied={copied === 'public'}
                rows={5}
              />
            </div>
          ) : (
            <div className="mt-4">
              <label className="form-label" htmlFor="jwt-secret">HMAC secret</label>
              <div className="flex gap-2">
                <input
                  id="jwt-secret"
                  type="text"
                  value={secret}
                  onInput={(e) => setSecret(e.currentTarget.value)}
                  className="form-input min-w-0 flex-1 font-mono"
                  placeholder="Paste a secret or generate one"
                  spellcheck={false}
                  autocomplete="off"
                />
                <button type="button" onClick={() => copy(secret, 'secret')} className="btn btn-secondary" disabled={!secret}>
                  {copied === 'secret' ? '✓ Copied' : 'Copy'}
                </button>
              </div>
              <p className="mt-1 text-xs text-[var(--muted)]">
                Used as UTF-8 text, matching <code className="font-mono">jwt.sign(payload, secret)</code> when the secret is a string.
                A value from the{' '}
                <a href="/jwt-secret" className="font-semibold text-[var(--accent-strong)] hover:underline">
                  JWT secret generator
                </a>{' '}
                can be pasted as-is.
              </p>
            </div>
          )}
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <div className="min-w-0">
            <label className="form-label" htmlFor="jwt-header">Header JSON</label>
            <textarea
              id="jwt-header"
              value={headerText}
              onInput={(e) => setHeaderText(e.currentTarget.value)}
              className="form-textarea h-36 w-full font-mono text-sm"
              spellcheck={false}
            />
          </div>
          <div className="min-w-0">
            <label className="form-label" htmlFor="jwt-payload">Payload JSON</label>
            <textarea
              id="jwt-payload"
              value={payloadText}
              onInput={(e) => setPayloadText(e.currentTarget.value)}
              className="form-textarea h-36 w-full font-mono text-sm"
              spellcheck={false}
            />
          </div>
        </div>

        <div className="mt-4">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold">Signed token</h3>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => copy(token, 'token')} className="btn btn-secondary" disabled={!token}>
                {copied === 'token' ? '✓ Copied' : 'Copy token'}
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                disabled={!token}
                onClick={() => setPastedToken(token)}
              >
                Inspect this token
              </button>
            </div>
          </div>
          <textarea
            readOnly
            value={token}
            aria-label="Signed JWT"
            className="form-textarea h-28 w-full bg-[var(--band)] font-mono text-sm"
            placeholder="The signed token appears here."
          />
          {encodeError && (
            <p
              role={/Enter an HMAC secret|RSA private key/.test(encodeError) ? 'status' : 'alert'}
              className={`mt-2 text-sm ${/Enter an HMAC secret|RSA private key/.test(encodeError) ? 'text-[var(--muted)]' : 'text-[var(--danger-text)]'}`}
            >
              {encodeError}
            </p>
          )}
          <p className="mt-1 text-xs text-[var(--muted)]">
            Header and payload are parsed and re-serialized without extra whitespace before signing.
          </p>
        </div>
      </section>

      <section className="mb-8">
        <h2 className="mb-2 text-xl font-semibold">Decode and verify</h2>
        <p className="mb-4 text-sm text-[var(--muted)]">
          Paste a token to read the header and payload. Add the HMAC secret or the RS256 public key above to check the signature.
        </p>
        <label className="form-label" htmlFor="jwt-paste">JWT</label>
        <textarea
          id="jwt-paste"
          value={pastedToken}
          onInput={(e) => setPastedToken(e.currentTarget.value)}
          className="form-textarea h-24 w-full font-mono text-sm"
          placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
          spellcheck={false}
        />
        {inspectError && (
          <p role="alert" className="mt-2 text-sm text-[var(--danger-text)]">{inspectError}</p>
        )}
        {inspected && (
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <JsonBlock label="Header" value={inspected.header} />
            <JsonBlock label="Payload" value={inspected.payload} />
          </div>
        )}
        {verify && verify.status !== 'malformed' && (
          <p
            role="status"
            className={`mt-4 rounded-[10px] border px-3 py-2 text-sm ${
              verify.status === 'valid'
                ? 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent-strong)]'
                : verify.status === 'invalid'
                  ? 'border-[var(--danger-border)] bg-[var(--danger-bg)] text-[var(--danger-text)]'
                  : 'border-[var(--border)] bg-[var(--band)] text-[var(--muted)]'
            }`}
          >
            {verify.status === 'valid' ? 'Signature is valid.' : verify.message}
          </p>
        )}
      </section>

      <section className="mb-8">
        <h2 className="mb-4 text-xl font-semibold">Frequently asked questions</h2>
        <div className="space-y-4">
          {jwtFaqs.map((item) => (
            <div key={item.q} className="glass-lite rounded-[14px] p-4">
              <h3 className="mb-1.5 text-15 font-semibold text-[var(--foreground)]">{item.q}</h3>
              <p className="text-14 leading-relaxed text-[var(--body)]">{item.a}</p>
            </div>
          ))}
        </div>
      </section>

      <RelatedContent {...jwtRelated} />
    </GeneratorLayout>
  )
}

function KeyField({
  id,
  label,
  value,
  onChange,
  onCopy,
  copied,
  rows,
}: {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  onCopy: () => void
  copied: boolean
  rows: number
}) {
  return (
    <div>
      <div className="mb-1 flex items-center justify-between gap-2">
        <label className="form-label mb-0" htmlFor={id}>{label}</label>
        <button type="button" onClick={onCopy} className="btn btn-secondary" disabled={!value}>
          {copied ? '✓ Copied' : 'Copy'}
        </button>
      </div>
      <textarea
        id={id}
        value={value}
        onInput={(e) => onChange(e.currentTarget.value)}
        rows={rows}
        className="form-textarea w-full font-mono text-xs"
        spellcheck={false}
        autocomplete="off"
      />
    </div>
  )
}

function JsonBlock({ label, value }: { label: string; value: Record<string, unknown> }) {
  return (
    <div className="min-w-0">
      <h3 className="form-label">{label}</h3>
      <pre className="overflow-x-auto rounded-[10px] border border-[var(--hairline)] bg-[var(--band)] p-3 text-sm">
        {JSON.stringify(value, null, 2)}
      </pre>
    </div>
  )
}
