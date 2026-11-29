import { useEffect, useRef, useState } from 'react'
import { tokenizeSecret } from '@/lib/syntax-color'

export interface GeneratedValueProps {
  value: string
  label?: string
  entropy?: number
  format?: string
  onRegenerate?: () => void
}

export function GeneratedValue({
  value,
  label,
  entropy,
  format,
  onRegenerate,
}: GeneratedValueProps) {
  const [copied, setCopied] = useState(false)
  const copyTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  useEffect(() => () => clearTimeout(copyTimer.current), [])

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value)
      clearTimeout(copyTimer.current)
      setCopied(true)
      copyTimer.current = setTimeout(() => setCopied(false), 1600)
    } catch (err) {
      console.error('Failed to copy:', err)
    }
  }

  const tokens = tokenizeSecret(value)

  return (
    <div className="space-y-2">
      {(label || entropy || format || onRegenerate) && (
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            {label && <span className="text-sm font-medium">{label}</span>}
            {entropy && <span className="badge badge-entropy">{entropy} bits</span>}
            {format && <span className="text-xs text-[var(--muted)]">{format}</span>}
          </div>
          {onRegenerate && (
            <button type="button" onClick={onRegenerate} className="btn-ghost p-1" title="Regenerate" aria-label="Regenerate">
              <RefreshIcon />
            </button>
          )}
        </div>
      )}
      <div
        className={`generated-key glass-lite transition-colors hover:bg-[var(--glass-hover)] ${copied ? 'copied' : ''}`}
        onClick={handleCopy}
      >
        <code className="flex-1 overflow-x-auto break-all secret-val">
          {tokens.map((token, idx) =>
            token.kind === 'text' ? (
              token.text
            ) : (
              <span key={idx} className={token.kind === 'digit' ? 'syn-d' : 'syn-s'}>
                {token.text}
              </span>
            ),
          )}
        </code>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            handleCopy()
          }}
          aria-label={copied ? 'Copied value' : 'Copy value'}
          className={`shrink-0 rounded-[9px] px-2.5 py-1 font-sans text-13 font-semibold transition-colors hover:bg-[var(--tint-neutral)] ${
            copied ? 'text-[var(--accent-strong)]' : 'text-[var(--muted-foreground)] hover:text-[var(--accent-strong)]'
          }`}
        >
          {copied ? 'Copied ✓' : 'Copy'}
        </button>
      </div>
    </div>
  )
}

function RefreshIcon() {
  return (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
    </svg>
  )
}
