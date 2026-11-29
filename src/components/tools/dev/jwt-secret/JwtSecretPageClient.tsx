import { useState, useEffect, useCallback } from 'react'
import { generators } from '@/lib/crypto'
import { tokenizeSecret } from '@/lib/syntax-color'
import { Toast, useToast } from '@/components/preact/generator/Toast'
import { useRegenerateHotkey } from '@/components/preact/generator/useRegenerateHotkey'
import { BulkGenerator } from '@/components/preact/BulkGenerator'
import { type Algorithm, algorithmInfo, decodeJWT, type DecodedJwt, DEMO_TOKEN } from './jwt-utils'
import { JwtDecoder } from './JwtDecoder'
import { JwtExpiryCalculator } from './JwtExpiryCalculator'
import { JwtDebugger } from './JwtDebugger'
import { JwtClaimsBuilder } from './JwtClaimsBuilder'

type WorkbenchTab = 'decoder' | 'claims' | 'expiry' | 'debugger' | 'bulk'

const WORKBENCH_TABS: Array<{ id: WorkbenchTab; label: string }> = [
  { id: 'decoder', label: 'Decoder' },
  { id: 'claims', label: 'Claims Builder' },
  { id: 'expiry', label: 'Expiry Calculator' },
  { id: 'debugger', label: 'Debugger' },
  { id: 'bulk', label: 'Bulk Export' },
]

function ColoredSecret({ value }: { value: string }) {
  if (!value) return null
  const tokens = tokenizeSecret(value)
  return (
    <>
      {tokens.map((tok, i) =>
        tok.kind === 'text' ? (
          <span key={i}>{tok.text}</span>
        ) : (
          <span key={i} className={tok.kind === 'digit' ? 'syn-d' : 'syn-s'}>
            {tok.text}
          </span>
        ),
      )}
    </>
  )
}

export default function JwtSecretPageClient() {
  const [algorithm, setAlgorithm] = useState<Algorithm>('HS256')
  const [format, setFormat] = useState<'base64' | 'hex'>('base64')
  const [values, setValues] = useState<string[]>(() => Array.from({ length: 4 }, () => ''))
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null)
  const [activeTab, setActiveTab] = useState<WorkbenchTab>('decoder')
  const [toastMessage, flash] = useToast()

  // Shared between the decoder and debugger sub-tools
  const [jwtInput, setJwtInput] = useState('')
  const [decodedJWT, setDecodedJWT] = useState<DecodedJwt | null>(null)

  const info = algorithmInfo[algorithm]
  const isAsymmetric = algorithm === 'RS256' || algorithm === 'ES256'
  const secretBytes = isAsymmetric ? 32 : info.bytes
  const secretBits = secretBytes * 8

  const generateSecret = useCallback(() => {
    if (algorithm === 'RS256' || algorithm === 'ES256') {
      if (format === 'hex') {
        return generators.hex(32)
      }
      return `${algorithm}_requires_key_pair_generation_see_examples_below`
    }

    if (format === 'hex') {
      return generators.hex(algorithmInfo[algorithm].bytes)
    }
    return generators.jwtSecret(algorithm as 'HS256' | 'HS384' | 'HS512')
  }, [algorithm, format])

  const generateAll = useCallback(() => {
    setValues(Array.from({ length: 4 }, () => generateSecret()))
    setJwtInput(DEMO_TOKEN)
    setDecodedJWT(decodeJWT(DEMO_TOKEN))
  }, [generateSecret])

  const regenerateValue = useCallback(
    (index: number) => {
      setValues((current) => {
        const next = [...current]
        next[index] = generateSecret()
        return next
      })
    },
    [generateSecret],
  )

  const handleJWTDecode = useCallback((token: string) => {
    setJwtInput(token)
    setDecodedJWT(decodeJWT(token))
  }, [])

  useEffect(() => {
    generateAll()
  }, [generateAll])

  // Broadcast live algorithm / secret / byte length to static Astro sections below
  useEffect(() => {
    const detail = {
      algorithm,
      secret: values[0] || '',
      bytes: secretBytes,
      bits: secretBits,
      format,
    }
    ;(window as Window & { __rkgJwtState?: typeof detail }).__rkgJwtState = detail
    window.dispatchEvent(new CustomEvent('rkg:jwt-state', { detail }))
  }, [algorithm, values, secretBytes, secretBits, format])

  const handleCopyOne = useCallback(
    async (index: number) => {
      const val = values[index] ?? ''
      if (!val) return
      try {
        await navigator.clipboard.writeText(val)
        setCopiedIdx(index)
        flash('Copied JWT secret')
        window.setTimeout(() => {
          setCopiedIdx((curr) => (curr === index ? null : curr))
        }, 1400)
      } catch {
        // Ignore clipboard errors
      }
    },
    [values, flash],
  )

  const handleCopyAll = useCallback(async () => {
    const nonEmpty = values.filter(Boolean)
    if (nonEmpty.length === 0) return
    try {
      await navigator.clipboard.writeText(nonEmpty.join('\n'))
      flash(`Copied ${nonEmpty.length} JWT secrets`)
    } catch {
      // Ignore clipboard errors
    }
  }, [values, flash])

  const handleRegenerateAll = useCallback(() => {
    generateAll()
    flash('Regenerated JWT secrets')
  }, [generateAll, flash])

  // `R` regenerates everything when no field has focus
  useRegenerateHotkey(handleRegenerateAll)

  const meterSegments = secretBits >= 256 ? 8 : secretBits >= 128 ? 7 : 6

  return (
    <>
      {/* Main Option 12a/13a Generator Unit */}
      <div className="glass card unit">
        <div className="unit-head">
          <h3>JWT secret</h3>
          <select
            id="jwt-algorithm"
            aria-label="JWT signing algorithm"
            className="unit-select"
            value={algorithm}
            onChange={(e) => setAlgorithm(e.currentTarget.value as Algorithm)}
          >
            <option value="HS256">HS256 (256-bit)</option>
            <option value="HS384">HS384 (384-bit)</option>
            <option value="HS512">HS512 (512-bit)</option>
            <option value="RS256">RS256 (RSA-SHA256)</option>
            <option value="ES256">ES256 (ECDSA-SHA256)</option>
          </select>
          <select
            id="jwt-format"
            aria-label="Secret encoding format"
            className="unit-select"
            value={format}
            onChange={(e) => setFormat(e.currentTarget.value as 'base64' | 'hex')}
          >
            <option value="base64">Base64</option>
            <option value="hex">Hex</option>
          </select>
          <span className="spacer" />
          <button type="button" className="btn-sm" onClick={handleCopyAll}>
            Copy all
          </button>
          <button type="button" className="btn-dark" onClick={handleRegenerateAll}>
            ↻ Regenerate
          </button>
        </div>

        <ul className="rows">
          {values.map((val, i) => (
            <li key={i} className={`unit-row${copiedIdx === i ? ' is-copied' : ''}`}>
              <button
                type="button"
                onClick={() => handleCopyOne(i)}
                aria-label="Copy this JWT secret"
                className="flex min-w-0 flex-1 items-center justify-between gap-3 bg-transparent text-left"
              >
                <code className="val secret-val">
                  <ColoredSecret value={val} />
                </code>
                <span className="copy">{copiedIdx === i ? 'Copied ✓' : 'Copy'}</span>
              </button>
              <button
                type="button"
                onClick={() => regenerateValue(i)}
                aria-label="Regenerate this JWT secret"
                title="Regenerate this secret"
                className="grid h-8 w-8 shrink-0 place-items-center rounded-[8px] bg-[var(--tint-neutral)] text-sm text-[var(--muted)] transition-colors hover:bg-[var(--glass-hover)] hover:text-[var(--accent-strong)]"
              >
                ↻
              </button>
            </li>
          ))}
        </ul>

        <div className="unit-foot meter-foot">
          <div>
            <div className="meter" aria-hidden="true">
              {Array.from({ length: 8 }, (_, idx) => (
                <i key={idx} className={idx < meterSegments ? 'on' : ''} />
              ))}
            </div>
            <div className="meter-scale">
              <span>0</span>
              <span>weak 40</span>
              <span>ok 64</span>
              <span>strong 80</span>
              <span>128+ bits</span>
            </div>
          </div>
          <div className="right">
            <b>{isAsymmetric ? 'Asymmetric' : 'Excellent'}</b> · {secretBits} bits ({secretBytes} bytes)
            <small>
              Click a row to copy · <b>R</b> regenerates
            </small>
          </div>
        </div>
      </div>

      {/* Interactive JWT Workbench Tabs */}
      <div className="glass card mt-4 overflow-hidden">
        <div className="gen-tabs" role="tablist" aria-label="JWT workbench tools">
          {WORKBENCH_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              onClick={() => setActiveTab(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="p-4 md:p-5 [&>section]:mb-0">
          {activeTab === 'decoder' && (
            <JwtDecoder jwtInput={jwtInput} decodedJWT={decodedJWT} onDecode={handleJWTDecode} />
          )}
          {activeTab === 'claims' && <JwtClaimsBuilder />}
          {activeTab === 'expiry' && <JwtExpiryCalculator />}
          {activeTab === 'debugger' && (
            <JwtDebugger jwtInput={jwtInput} decodedJWT={decodedJWT} onDecode={handleJWTDecode} />
          )}
          {activeTab === 'bulk' && (
            <div>
              <h3 className="mb-1 text-16 font-semibold">Bulk Export JWT Secrets</h3>
              <p className="mb-4 text-14 text-[var(--muted)]">
                Generate multiple {algorithm} ({format}) secrets at once and export as CSV or JSON.
              </p>
              <BulkGenerator
                generateFn={generateSecret}
                getBits={() => secretBits}
                label="jwt-secrets"
              />
            </div>
          )}
        </div>
      </div>

      <Toast message={toastMessage} />
    </>
  )
}
