import { useState } from 'react'

/** JWT Claims Builder — standard-claim inputs with a live claims preview. */
export function JwtClaimsBuilder() {
  const [iss, setIss] = useState('')
  const [sub, setSub] = useState('')
  const [aud, setAud] = useState('')
  const [expiryHours, setExpiryHours] = useState(24)
  const [scopes, setScopes] = useState('')
  const [customKey, setCustomKey] = useState('')
  const [customValue, setCustomValue] = useState('')
  const [customClaims, setCustomClaims] = useState<Record<string, string>>({})
  const [copied, setCopied] = useState(false)

  const nowSec = Math.floor(Date.now() / 1000)
  const claimsPayload: Record<string, string | number> = {
    iss: iss || 'your-app.com',
    sub: sub || 'user-123',
    aud: aud || 'api.example.com',
    iat: nowSec,
    exp: nowSec + (expiryHours || 24) * 3600,
    scope: scopes || 'read:profile write:posts',
    role: 'user',
    email: 'user@example.com',
    ...customClaims,
  }

  const claimsJson = JSON.stringify(claimsPayload, null, 2)

  const handleAddCustom = () => {
    const key = customKey.trim()
    const val = customValue.trim()
    if (!key) return
    setCustomClaims((prev) => ({ ...prev, [key]: val }))
    setCustomKey('')
    setCustomValue('')
  }

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(claimsJson)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {
      // Ignore clipboard errors
    }
  }

  return (
    <section className="mb-8">
      <h2 className="mb-2 text-20 font-bold tracking-[-0.01em]">JWT Claims Builder</h2>
      <p className="mb-5 text-15 leading-[1.6] text-[var(--muted)]">
        Build standard JWT claims with validation and examples.
      </p>

      <div className="card p-6 shadow-[var(--shadow-sm)]">
        <div className="grid gap-6 md:grid-cols-2">
          <div className="space-y-4">
            <h3 className="text-16 font-semibold">Standard Claims</h3>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="form-label">Issuer (iss)</label>
                <input
                  type="text"
                  value={iss}
                  onChange={(e) => setIss(e.currentTarget.value)}
                  className="form-input w-full text-sm"
                  placeholder="your-app.com"
                />
              </div>
              <div>
                <label className="form-label">Subject (sub)</label>
                <input
                  type="text"
                  value={sub}
                  onChange={(e) => setSub(e.currentTarget.value)}
                  className="form-input w-full text-sm"
                  placeholder="user-123"
                />
              </div>
              <div>
                <label className="form-label">Audience (aud)</label>
                <input
                  type="text"
                  value={aud}
                  onChange={(e) => setAud(e.currentTarget.value)}
                  className="form-input w-full text-sm"
                  placeholder="api.example.com"
                />
              </div>
              <div>
                <label className="form-label">Expiry (hours)</label>
                <input
                  type="number"
                  value={expiryHours}
                  onChange={(e) => setExpiryHours(parseInt(e.currentTarget.value, 10) || 24)}
                  className="form-input w-full text-sm"
                  placeholder="24"
                />
              </div>
            </div>

            <div>
              <label className="form-label">Scopes (space-separated)</label>
              <input
                type="text"
                value={scopes}
                onChange={(e) => setScopes(e.currentTarget.value)}
                className="form-input w-full text-sm"
                placeholder="read:profile write:posts admin"
              />
            </div>

            <h4 className="mt-6 text-15 font-semibold">Custom Claims</h4>
            <div className="space-y-2">
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="text"
                  value={customKey}
                  onChange={(e) => setCustomKey(e.currentTarget.value)}
                  className="form-input text-sm"
                  placeholder="Claim name"
                />
                <input
                  type="text"
                  value={customValue}
                  onChange={(e) => setCustomValue(e.currentTarget.value)}
                  className="form-input text-sm"
                  placeholder="Value"
                />
                <button
                  type="button"
                  onClick={handleAddCustom}
                  className="min-h-10 rounded-[9px] border border-[var(--accent-border)] bg-[var(--accent-soft)] px-3 text-14 font-semibold text-[var(--accent-strong)] transition-colors hover:border-[var(--accent)]"
                >
                  Add
                </button>
              </div>
            </div>
          </div>

          <div>
            <h3 className="mb-3 text-16 font-semibold">Generated Claims Preview</h3>
            <pre className="h-64 overflow-x-auto rounded-[10px] border border-[var(--hairline)] bg-[var(--band)] p-4 text-sm">
              {claimsJson}
            </pre>
            <button type="button" onClick={handleCopy} className="btn btn-primary mt-3 w-full">
              {copied ? '✓ Copied Claims JSON' : 'Copy Claims JSON'}
            </button>
          </div>
        </div>
      </div>
    </section>
  )
}
