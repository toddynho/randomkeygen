import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react'
import { DetailSubnav } from '../DetailSubnav'
import { HowToSteps, type HowToStep } from './HowToSteps'
import { TOOL_DIRECTORY, type DirectoryCategory, type DirectoryTool } from '@/lib/tool-directory'

export interface GeneratorLayoutProps {
  title: string
  description: string
  children: ReactNode
  breadcrumbItems: Array<{ name: string; url: string }>
  schema?: Record<string, unknown>[]
  /** Optional 3-step "How to use" cards, rendered below children. */
  howToSteps?: HowToStep[]
  howToHeading?: string
  /** Optional storage-advice callout (e.g. <PasswordManagerNextStep />), rendered last. */
  storageCallout?: ReactNode
}

interface TocItem {
  id: string
  label: string
}

interface RailCallout {
  lead: string
  body: string
  href: string
  linkText: string
}

const CATEGORY_CALLOUTS: Record<string, RailCallout> = {
  passwords: {
    lead: 'Store generated passwords safely.',
    body: 'Use a unique password for every account and save it in a reputable password manager.',
    href: '/guides/choosing-a-password-manager',
    linkText: 'Choosing a password manager ›',
  },
  developer: {
    lead: 'Keep secrets out of git.',
    body: 'Load API keys, tokens, and signing secrets from environment variables or a secrets manager.',
    href: '/guides/api-key-best-practices',
    linkText: 'API key best practices ›',
  },
  encryption: {
    lead: 'Protect key material at rest.',
    body: 'Store symmetric and private keys in a KMS or HSM — never hardcode them in source files.',
    href: '/guides/encryption-explained',
    linkText: 'Encryption explained ›',
  },
}

const SIBLING_LABELS: Record<string, string> = {
  passwords: 'More password tools',
  developer: 'More developer tools',
  encryption: 'More encryption tools',
}

function normalizeUrl(url: string): string {
  if (!url) return ''
  const trimmed = url.trim().replace(/\/+$/, '')
  return trimmed || '/'
}

function slugifyHeading(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

function resolveRailContext(breadcrumbItems: Array<{ name: string; url: string }>): {
  category: DirectoryCategory
  siblings: DirectoryTool[]
  siblingsLabel: string
  callout: RailCallout
} {
  const last = breadcrumbItems[breadcrumbItems.length - 1]
  const currentUrl = normalizeUrl(last?.url ?? '')

  let matchedCategory: DirectoryCategory | undefined
  let matchedSectionIndex = -1

  if (currentUrl) {
    for (const category of TOOL_DIRECTORY) {
      const sectionIdx = category.sections.findIndex((section) =>
        section.tools.some((tool) => normalizeUrl(tool.href) === currentUrl),
      )
      if (sectionIdx !== -1) {
        matchedCategory = category
        matchedSectionIndex = sectionIdx
        break
      }
    }
  }

  if (!matchedCategory) {
    for (let i = breadcrumbItems.length - 1; i >= 0; i--) {
      const item = breadcrumbItems[i]
      const url = normalizeUrl(item.url)
      const byHref = TOOL_DIRECTORY.find((cat) => normalizeUrl(cat.href) === url)
      if (byHref) {
        matchedCategory = byHref
        break
      }
      const lower = `${url} ${item.name}`.toLowerCase()
      if (lower.includes('encrypt') || lower.includes('crypto') || lower.includes('hash')) {
        matchedCategory = TOOL_DIRECTORY.find((cat) => cat.slug === 'encryption')
        break
      }
      if (lower.includes('develop') || lower.includes('api') || lower.includes('jwt') || lower.includes('uuid')) {
        matchedCategory = TOOL_DIRECTORY.find((cat) => cat.slug === 'developer')
        break
      }
      if (lower.includes('password') || lower.includes('passphrase') || lower.includes('pin')) {
        matchedCategory = TOOL_DIRECTORY.find((cat) => cat.slug === 'passwords')
        break
      }
    }
  }

  const category = matchedCategory ?? TOOL_DIRECTORY[0]
  const seen = new Set<string>(currentUrl ? [currentUrl] : [])
  const siblings: DirectoryTool[] = []

  const pushUnique = (tool: DirectoryTool) => {
    const normalized = normalizeUrl(tool.href)
    if (seen.has(normalized) || siblings.length >= 5) return
    seen.add(normalized)
    siblings.push(tool)
  }

  if (matchedSectionIndex !== -1) {
    for (const tool of category.sections[matchedSectionIndex].tools) {
      pushUnique(tool)
    }
  }

  // Fill remaining slots from the rest of the category (popular tools first)
  const otherTools = category.sections.flatMap((section, idx) =>
    idx === matchedSectionIndex ? [] : section.tools,
  )
  for (const tool of otherTools) {
    if (tool.popular) pushUnique(tool)
  }
  for (const tool of otherTools) {
    pushUnique(tool)
  }

  return {
    category,
    siblings,
    siblingsLabel: SIBLING_LABELS[category.slug] ?? `More ${category.label} tools`,
    callout: CATEGORY_CALLOUTS[category.slug] ?? CATEGORY_CALLOUTS.passwords,
  }
}

export function GeneratorLayout({
  title,
  description,
  children,
  breadcrumbItems,
  schema = [],
  howToSteps,
  howToHeading,
  storageCallout,
}: GeneratorLayoutProps) {
  const mainRef = useRef<HTMLDivElement>(null)
  const [tocItems, setTocItems] = useState<TocItem[]>([])
  const [activeId, setActiveId] = useState('generator')

  const railContext = useMemo(() => resolveRailContext(breadcrumbItems), [breadcrumbItems])

  useEffect(() => {
    const container = mainRef.current
    if (!container) return

    const usedIds = new Set<string>(['generator'])
    const found: TocItem[] = [{ id: 'generator', label: 'Generator' }]

    const headings = Array.from(container.querySelectorAll<HTMLHeadingElement>('h2'))
    for (const heading of headings) {
      if (heading.closest('.unit, .output-panel, aside, [data-toc-ignore]')) continue
      const label = heading.textContent?.trim() ?? ''
      if (!label || label.startsWith('Generated ')) continue

      let id = heading.id?.trim()
      if (!id) {
        const base = slugifyHeading(label) || 'section'
        id = base
        let suffix = 2
        while (usedIds.has(id)) {
          id = `${base}-${suffix++}`
        }
        heading.id = id
      }
      if (!heading.style.scrollMarginTop) {
        heading.style.scrollMarginTop = '28px'
      }
      if (!usedIds.has(id)) {
        usedIds.add(id)
        found.push({ id, label })
      }
    }

    setTocItems(found)

    if (found.length < 2) return

    let frame = 0
    const updateActive = () => {
      frame = 0
      const scrollY = window.scrollY
      const atBottom =
        window.innerHeight + scrollY >= document.documentElement.scrollHeight - 24
      if (atBottom) {
        setActiveId(found[found.length - 1].id)
        return
      }

      let current = found[0].id
      for (const item of found) {
        const el = document.getElementById(item.id)
        if (!el) continue
        if (el.getBoundingClientRect().top <= 130) {
          current = item.id
        }
      }
      setActiveId(current)
    }

    const onScroll = () => {
      if (!frame) {
        frame = window.requestAnimationFrame(updateActive)
      }
    }

    updateActive()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      window.removeEventListener('scroll', onScroll)
      if (frame) window.cancelAnimationFrame(frame)
    }
  }, [title])

  return (
    <>
      {schema.map((schemaItem, index) => (
        <script
          key={index}
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(schemaItem) }}
        />
      ))}
      <DetailSubnav items={breadcrumbItems} />

      <div className="page-container tool-shell pb-12">
        <header className="gen-head-page">
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <span className="glass-lite pill eyebrow">Free · Private · Client-side</span>
            <a
              href="/guides/how-randomkeygen-works"
              className="glass-lite pill text-[var(--accent-strong)] transition-colors hover:border-[var(--accent)] hover:bg-[var(--glass-hover)]"
            >
              <span aria-hidden="true" className="dot" />
              Generated locally — never transmitted
            </a>
          </div>
          <h1>{title}</h1>
          <p className="lede">{description}</p>
        </header>

        <div className="gen-grid">
          <div ref={mainRef} className="min-w-0">
            <div id="generator" className="scroll-mt-7 min-w-0">
              {children}
            </div>

            {howToSteps && howToSteps.length > 0 && (
              <HowToSteps steps={howToSteps} heading={howToHeading} />
            )}

            {storageCallout && <div className="mt-6 min-w-0">{storageCallout}</div>}
          </div>

          <aside className="gen-rail grid-cols-1" aria-label="Tool sidebar">
            {tocItems.length >= 2 && (
              <div className="glass guide-toc-card min-w-0 max-w-full">
                <p className="guide-rail-label">On this page</p>
                <nav aria-label="On this page">
                  <ol>
                    {tocItems.map((item) => (
                      <li key={item.id}>
                        <a
                          href={`#${item.id}`}
                          className={activeId === item.id ? 'active' : undefined}
                          onClick={() => setActiveId(item.id)}
                        >
                          {item.label}
                        </a>
                      </li>
                    ))}
                  </ol>
                </nav>
              </div>
            )}

            {railContext.siblings.length > 0 && (
              <div className="glass guide-toc-card rail-sibs grid-cols-1 min-w-0 max-w-full overflow-hidden">
                <p className="guide-rail-label">{railContext.siblingsLabel}</p>
                {railContext.siblings.map((tool) => (
                  <a key={tool.href} href={tool.href} className="min-w-0 max-w-full">
                    <strong className="min-w-0 truncate font-medium">{tool.name}</strong>
                    <span style={{ minWidth: 0, flexShrink: 1 }}>{tool.blurb}</span>
                  </a>
                ))}
              </div>
            )}

            <div className="glass rail-callout min-w-0 max-w-full">
              <b>{railContext.callout.lead}</b> {railContext.callout.body}{' '}
              <a href={railContext.callout.href}>{railContext.callout.linkText}</a>
            </div>
          </aside>
        </div>
      </div>
    </>
  )
}
