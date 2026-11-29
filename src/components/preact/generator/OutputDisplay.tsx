import { type ReactNode, useEffect, useRef, useState } from 'react'
import { GeneratedValue } from '../GeneratedValue'
import { ResultRow } from './ResultRow'
import { buildValuesCsv, downloadCsv } from '../BulkGenerator'

export interface BulkCsvConfig {
  /** Generates one fresh value for the export. */
  generate: () => string
  /** Optional entropy estimator for the estimated_entropy_bits column. */
  getBits?: (value: string) => number
  filename?: string
  /** Called after a successful export, e.g. to flash a toast. */
  onExport?: (count: number) => void
}

export interface OutputDisplayProps {
  values?: string[]
  onRegenerate?: (index: number) => void
  title?: string
  children?: ReactNode
  /** Plural noun for the card header ("Generated {noun}") and row aria-labels. */
  noun?: string
  /** Per-value entropy estimator — switches rendering to the results-card rows. */
  getBits?: (value: string) => number
  /** "↻ Regenerate all" header button. */
  onRegenerateAll?: () => void
  /** Footer band: bulk qty select + CSV export + sensitive-values caption. */
  bulkCsv?: BulkCsvConfig
}

export function OutputDisplay({
  values,
  onRegenerate,
  title = 'Generated Values',
  children,
  noun,
  getBits,
  onRegenerateAll,
  bulkCsv,
}: OutputDisplayProps) {
  const [bulkQty, setBulkQty] = useState('25')
  const [copiedAll, setCopiedAll] = useState(false)
  const copyTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  useEffect(() => () => clearTimeout(copyTimer.current), [])

  if (children) {
    return (
      <section className="mb-8">
        {children}
      </section>
    )
  }

  if (!values || values.length === 0) return null

  if (getBits) {
    const pluralNoun = noun ?? 'values'
    const singularNoun = pluralNoun.replace(/s$/, '')

    const handleCopyAll = async () => {
      const nonEmpty = values.filter(Boolean)
      if (nonEmpty.length === 0) return
      try {
        await navigator.clipboard.writeText(nonEmpty.join('\n'))
        clearTimeout(copyTimer.current)
        setCopiedAll(true)
        copyTimer.current = setTimeout(() => setCopiedAll(false), 1600)
      } catch (err) {
        console.error('Failed to copy all values:', err)
      }
    }

    const exportCsv = () => {
      const count = parseInt(bulkQty, 10)
      if (!bulkCsv) return
      const rows = Array.from({ length: count }, () => {
        const value = bulkCsv.generate()
        return { value, bits: bulkCsv.getBits?.(value) ?? getBits(value) }
      })
      downloadCsv(buildValuesCsv(rows), bulkCsv.filename ?? `generated-${pluralNoun}.csv`)
      bulkCsv.onExport?.(count)
    }

    return (
      <section className="glass card unit mb-6">
        <div className="unit-head">
          <h2>Generated {pluralNoun}</h2>
          <span className="spacer" />
          <button
            type="button"
            onClick={handleCopyAll}
            aria-label={`Copy all generated ${pluralNoun}`}
            className={`btn-sm ${copiedAll ? 'border-[var(--accent-border)] text-[var(--accent-strong)]' : ''}`}
          >
            {copiedAll ? 'Copied ✓' : 'Copy all'}
          </button>
          {onRegenerateAll && (
            <button
              type="button"
              onClick={onRegenerateAll}
              className="btn-dark"
            >
              ↻ Regenerate all
            </button>
          )}
        </div>
        <div>
          {values.map((value, i) => (
            <ResultRow
              key={i}
              value={value}
              bits={getBits(value)}
              noun={singularNoun}
              onRegenerate={onRegenerate ? () => onRegenerate(i) : undefined}
            />
          ))}
        </div>
        {bulkCsv ? (
          <div className="unit-foot">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-[var(--foreground)]">Bulk:</span>
              <select
                value={bulkQty}
                onChange={(e) => setBulkQty(e.currentTarget.value)}
                aria-label="Bulk quantity"
                className="unit-select"
              >
                <option value="10">10</option>
                <option value="25">25</option>
                <option value="50">50</option>
                <option value="100">100</option>
              </select>
              <button
                type="button"
                onClick={exportCsv}
                className="btn-sm border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent-strong)] hover:border-[var(--accent)]"
              >
                ⇩ Export CSV
              </button>
            </div>
            <span className="text-[12.5px] text-[var(--muted-foreground)]">
              Exported files contain sensitive values — delete after use.
            </span>
          </div>
        ) : (
          <div className="unit-foot">
            <span>
              Click any value to copy · <b>R</b> regenerates
            </span>
            <span>
              {values.length} {pluralNoun} · local-only
            </span>
          </div>
        )}
      </section>
    )
  }

  return (
    <section className="mb-8">
      {title && values.length > 1 && (
        <h2 className="text-xl font-semibold mb-4">{title}</h2>
      )}
      <div className="space-y-3">
        {values.map((value, i) => (
          <GeneratedValue
            key={i}
            value={value}
            onRegenerate={onRegenerate ? () => onRegenerate(i) : undefined}
          />
        ))}
      </div>
    </section>
  )
}
