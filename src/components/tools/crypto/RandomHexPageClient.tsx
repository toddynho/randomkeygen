import { useCallback, useEffect, useState } from 'react'
import { bytesToHex, getSecureRandom } from '@/lib/crypto'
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

type HexDelimiter = 'none' | '0x' | 'colon' | 'dash'

const breadcrumbItems = [
  { name: 'Home', url: '/' },
  { name: 'Encryption Key Generators', url: '/encryption' },
  { name: 'Random Hex Generator', url: '/random-hex' },
]

function formatHex(rawHex: string, uppercase: boolean, delimiter: HexDelimiter): string {
  const cased = uppercase ? rawHex.toUpperCase() : rawHex
  if (delimiter === '0x') return `0x${cased}`
  if (delimiter === 'colon' || delimiter === 'dash') {
    const sep = delimiter === 'colon' ? ':' : '-'
    return (cased.match(/.{1,2}/g) ?? [cased]).join(sep)
  }
  return cased
}

export default function RandomHexPageClient() {
  const [hexChars, setHexChars] = useState<number>(64)
  const [uppercase, setUppercase] = useState<boolean>(false)
  const [delimiter, setDelimiter] = useState<HexDelimiter>('none')
  const [values, setValues] = useState<string[]>(() => Array.from({ length: 6 }, () => ''))
  const [toastMessage, flash] = useToast()

  const generateOne = useCallback(() => {
    const byteCount = Math.ceil(hexChars / 2)
    const raw = bytesToHex(getSecureRandom(byteCount)).slice(0, hexChars)
    return formatHex(raw, uppercase, delimiter)
  }, [hexChars, uppercase, delimiter])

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
    flash('Generated new hex strings')
  }, [generateAll, flash])

  useRegenerateHotkey(handleGenerate)

  const bits = hexChars * 4
  const byteCount = hexChars / 2

  return (
    <GeneratorLayout
      title="Random Hex Generator"
      description="Generate cryptographically secure random hexadecimal strings, 32-char and 64-char hex keys, salts, and byte sequences locally in your browser using the Web Crypto API."
      breadcrumbItems={breadcrumbItems}
      storageCallout={
        <SecurityNotice type="info" title="1 hex character = 4 bits of entropy">
          <p className="mb-2">
            Every two hexadecimal characters (<code>0–9</code>, <code>a–f</code>) represent one random byte (8 bits). A{' '}
            <strong>64-character hex string</strong> equals 32 random bytes (256 bits)—the standard size for AES-256
            keys, HMAC-SHA256 secrets, and API tokens. Need the exact OpenSSL CLI equivalent? Try{' '}
            <a href="/openssl-rand-hex" className="font-semibold text-[var(--accent-strong)] hover:underline">
              openssl rand -hex 32
            </a>{' '}
            or{' '}
            <a href="/openssl-rand-base64" className="font-semibold text-[var(--accent-strong)] hover:underline">
              openssl rand -base64 32
            </a>.
          </p>
        </SecurityNotice>
      }
    >
      <GeneratorControls
        onGenerate={handleGenerate}
        generateLabel="Generate hex"
        readout={{
          bits,
          poolSize: 16,
          poolLabel: `${hexChars} hex chars (${byteCount} bytes)`,
        }}
      >
        <ControlField
          label="Length (Hex Characters / Bytes)"
          htmlFor="hex-length"
          type="select"
          value={hexChars}
          onChange={(v) => setHexChars(Number(v))}
          options={[
            { value: 8, label: '8 hex chars (4 bytes · 32-bit)' },
            { value: 16, label: '16 hex chars (8 bytes · 64-bit)' },
            { value: 32, label: '32 hex chars (16 bytes · 128-bit)' },
            { value: 48, label: '48 hex chars (24 bytes · 192-bit)' },
            { value: 64, label: '64 hex chars (32 bytes · 256-bit · Recommended)' },
            { value: 96, label: '96 hex chars (48 bytes · 384-bit)' },
            { value: 128, label: '128 hex chars (64 bytes · 512-bit)' },
          ]}
        />
        <ControlField
          label="Format"
          htmlFor="hex-delimiter"
          type="select"
          value={delimiter}
          onChange={(v) => setDelimiter(v as HexDelimiter)}
          options={[
            { value: 'none', label: 'Plain hex (a4f9...)' },
            { value: '0x', label: '0x prefix (0xa4f9...)' },
            { value: 'colon', label: 'Colon bytes (a4:f9:...)' },
            { value: 'dash', label: 'Dash bytes (a4-f9-...)' },
          ]}
        />
        <ControlField
          label="Case"
          htmlFor="hex-case"
          type="select"
          value={uppercase ? 'upper' : 'lower'}
          onChange={(v) => setUppercase(v === 'upper')}
          options={[
            { value: 'lower', label: 'lowercase (a–f)' },
            { value: 'upper', label: 'UPPERCASE (A–F)' },
          ]}
        />
      </GeneratorControls>

      <OutputDisplay
        values={values}
        noun="hex strings"
        getBits={() => bits}
        onRegenerate={regenerateRow}
        onRegenerateAll={handleGenerate}
      />

      <section className="mb-8">
        <BulkGenerator
          generateFn={generateOne}
          getBits={() => bits}
          label="hex strings"
          defaultCount={15}
          maxCount={100}
        />
      </section>

      <section className="mb-8">
        <h2 className="mb-4 text-xl font-semibold">Hex Length Quick Reference</h2>
        <div className="overflow-x-auto rounded-[12px] border border-[var(--border)]">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="bg-[var(--band)] text-left">
                <th className="border-b border-[var(--border)] px-4 py-2.5 font-semibold">Hex Chars</th>
                <th className="border-b border-[var(--border)] px-4 py-2.5 font-semibold">Bytes</th>
                <th className="border-b border-[var(--border)] px-4 py-2.5 font-semibold">Entropy</th>
                <th className="border-b border-[var(--border)] px-4 py-2.5 font-semibold">Common Use</th>
              </tr>
            </thead>
            <tbody className="text-[var(--body)]">
              {[
                ['16 chars', '8 bytes', '64 bits', 'Short nonces, trace IDs, correlation tokens'],
                ['32 chars', '16 bytes', '128 bits', 'AES-128 keys, cryptographic salts, UUID hex'],
                ['64 chars', '32 bytes', '256 bits', 'AES-256 keys, HMAC-SHA256 secrets, API/CSRF tokens'],
                ['128 chars', '64 bytes', '512 bits', 'HMAC-SHA512 secrets, JWT HS512, RFC 8784 PPKs'],
              ].map((row, idx) => (
                <tr key={row[0]} className={idx % 2 === 1 ? 'bg-[var(--band)]' : ''}>
                  {row.map((cell, j) => (
                    <td key={j} className={`px-4 py-2 ${idx < 3 ? 'border-b border-[var(--hairline)]' : ''} ${j < 2 ? 'font-mono' : ''}`}>
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="mb-8">
        <h2 className="mb-4 text-xl font-semibold">Generate Random Hex in CLI &amp; Code</h2>
        <div className="mb-6 space-y-3">
          <TerminalCommand
            command={`openssl rand -hex ${byteCount}`}
            description={`Generate ${hexChars} random hex characters (${byteCount} bytes) with OpenSSL`}
          />
          <TerminalCommand
            command={`python3 -c "import secrets; print(secrets.token_hex(${byteCount}))"`}
            description="Generate cryptographically secure hex in Python 3"
          />
          <TerminalCommand
            command={`node -e "console.log(require('crypto').randomBytes(${byteCount}).toString('hex'))"`}
            description="Generate random hex in Node.js"
          />
        </div>
        <CodeBlock
          filename="random-hex.ts"
          code={`// Browser / Web Crypto API (zero dependencies)
const bytes = new Uint8Array(${byteCount})
crypto.getRandomValues(bytes)
const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
console.log(hex) // ${hexChars} lowercase hex characters (${bits} bits)`}
        />
      </section>

      <section className="mb-8">
        <h2 className="mb-4 text-xl font-semibold">Related Generators</h2>
        <div className="grid gap-4 md:grid-cols-3">
          <a href="/openssl-rand-hex" className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-4 transition-colors hover:border-[var(--accent)]">
            <h3 className="mb-1 text-15 font-semibold text-[var(--accent-strong)]">OpenSSL rand -hex 32 →</h3>
            <p className="text-13 text-[var(--muted)]">Exact OpenSSL CLI companion with shell &amp; .env snippets.</p>
          </a>
          <a href="/openssl-rand-base64" className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-4 transition-colors hover:border-[var(--accent)]">
            <h3 className="mb-1 text-15 font-semibold text-[var(--accent-strong)]">Base64 Key Generator →</h3>
            <p className="text-13 text-[var(--muted)]">Compact Base64 keys (~33% shorter than hex).</p>
          </a>
          <a href="/aes-256-key" className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-4 transition-colors hover:border-[var(--accent)]">
            <h3 className="mb-1 text-15 font-semibold text-[var(--accent-strong)]">AES-256 Key Generator →</h3>
            <p className="text-13 text-[var(--muted)]">CNSA 2.0 256-bit encryption keys with IVs.</p>
          </a>
        </div>
      </section>

      <Toast message={toastMessage} />
    </GeneratorLayout>
  )
}
