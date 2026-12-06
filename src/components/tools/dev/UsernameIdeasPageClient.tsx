import { useState, useCallback, useMemo } from 'react'
import {
  DEFAULT_USERNAME_OPTIONS,
  generateUsernameBatch,
  type UsernameOptions,
} from '@/lib/username-generator'
import {
  GeneratorLayout,
  Toast,
  useToast,
  useRegenerateHotkey,
} from '@/components/preact'

export interface UsernameIdeaCategory {
  id: 'gaming' | 'short' | 'dev' | 'aesthetic' | 'creator' | 'privacy'
  label: string
  tagline: string
  description: string
  curated: readonly string[]
  generatorOptions: Partial<UsernameOptions>
}

export const IDEA_CATEGORIES: readonly UsernameIdeaCategory[] = [
  {
    id: 'gaming',
    label: 'Gaming & Esports',
    tagline: 'Twitch · Xbox · Steam · PSN',
    description: 'Punchy two-word handles and crisp myth/sci-fi tags built to stand out on leaderboards and streams.',
    curated: [
      'CobaltFalcon', 'ObsidianViper', 'LunarKestrel', 'CrimsonRonin',
      'GlacialWarden', 'PhantomDrifter', 'SolarBasilisk', 'TidalMaverick',
      'AshenValkyrie', 'KineticLynx', 'IronCorsair', 'ApexSpecter',
      'QuantumRaven', 'EmberPaladin', 'VelvetTempest', 'NordicJuggernaut',
    ],
    generatorOptions: { style: 'gaming', platform: 'any', separator: '', caseStyle: 'pascal', numberMode: 'none', maxLength: 16 },
  },
  {
    id: 'short',
    label: 'Short & Brandable',
    tagline: '6–10 chars · no numbers needed',
    description: 'Invented, pronounceable single-word names that fit strict 12-char Xbox and 15-char X limits cleanly.',
    curated: [
      'Velora', 'Kestrin', 'Solari', 'Dravon',
      'Lurena', 'Calexo', 'Zorvik', 'Maveli',
      'Fenric', 'Sylvex', 'Novera', 'Orvyn',
      'Taldor', 'Pylora', 'Brenik', 'Quinor',
    ],
    generatorOptions: { style: 'brandable', platform: 'xbox', separator: '', caseStyle: 'pascal', numberMode: 'none', maxLength: 10 },
  },
  {
    id: 'dev',
    label: 'Developer & GitHub',
    tagline: 'GitHub · npm · Mastodon',
    description: 'Clean, lowercase, hyphen-safe technical handles that look sharp on commits, repos, and docs.',
    curated: [
      'meridian-labs', 'cedar-dev', 'kernel-works', 'slate-craft',
      'harbor-io', 'quartz-sys', 'alder-ops', 'prism-code',
      'basalt-stack', 'juniper-cli', 'vertex-build', 'foundry-git',
      'signal-mesh', 'cairn-studio', 'relay-core', 'timber-sec',
    ],
    generatorOptions: { style: 'professional', platform: 'github', separator: '-', caseStyle: 'lower', numberMode: 'none', maxLength: 18 },
  },
  {
    id: 'aesthetic',
    label: 'Aesthetic & Cozy',
    tagline: 'Instagram · TikTok · Discord',
    description: 'Warm, nature-inspired lowercase handles with soft dots and memorable everyday imagery.',
    curated: [
      'amber.otter', 'crisp.maple', 'mellow.finch', 'sunny.willow',
      'pebble.brook', 'velvet.heron', 'lilac.breeze', 'honey.cedar',
      'misty.clover', 'dewy.sparrow', 'pastel.acorn', 'serene.linden',
      'quiet.juniper', 'saffron.wren', 'coastal.fern', 'starry.meadow',
    ],
    generatorOptions: { style: 'memorable', platform: 'instagram', separator: '.', caseStyle: 'lower', numberMode: 'none', maxLength: 18 },
  },
  {
    id: 'creator',
    label: 'Alliterative & Catchy',
    tagline: 'YouTube · Streaming · Social',
    description: 'Matching-initial pairs that roll off the tongue and stick in viewers’ memory immediately.',
    curated: [
      'CobaltComet', 'SilentSpruce', 'VelvetViper', 'FrostFalcon',
      'GoldenGlacier', 'MysticMirage', 'SolarSentinel', 'CrimsonCobra',
      'ShadowStriker', 'AmberAlbatross', 'LunarLancer', 'TidalTempest',
      'MarbleMeadow', 'BreezyBadger', 'CrispCardinal', 'WildWolverine',
    ],
    generatorOptions: { style: 'gaming', platform: 'any', separator: '', caseStyle: 'pascal', numberMode: 'none', alliterate: true, maxLength: 18 },
  },
  {
    id: 'privacy',
    label: 'Anonymous & Burner',
    tagline: 'Reddit · Forums · Email Aliases',
    description: 'Zero-PII compartmentalized handles for private forums, throwaway signups, and masked email aliases.',
    curated: [
      'relay.k7m4x2', 'cobalt.otter.482', 'vault-9p3w8m', 'beacon.4x7n2k',
      'slate-heron-741', 'mesh.r5v8t2', 'harbor.finch.319', 'seal-6w2q9n',
      'cairn.8j4k2p', 'spruce-lynx-528', 'route.m9d3v6', 'lantern.7b2x4r',
      'birch-wren-614', 'mask.p4t8y2', 'fjord.4k9n7w', 'grove-elk-835',
    ],
    generatorOptions: { style: 'burner', platform: 'email', separator: '.', caseStyle: 'lower', numberMode: '3', maxLength: 20 },
  },
] as const

export const IDEAS_FAQS = [
  {
    q: 'How do I come up with a unique username that isn’t already taken?',
    a: 'Avoid single common words or adding birth years (1995, 2002). Instead, pair an unexpected adjective with a concrete nature/myth noun (CobaltKestrel), use alliteration (VelvetViper), or generate a short 6–9 character coined phonetic name (Velora, Kestrin) — which is far more likely to be available across platforms without numbers.',
  },
  {
    q: 'What makes a good username for Instagram, TikTok, and Discord?',
    a: 'All three platforms use lowercase handles and allow periods (.) and underscores (_). Keep it under 15–18 characters, avoid trailing or consecutive periods, and pick words people can spell immediately after hearing them spoken aloud.',
  },
  {
    q: 'Should I use my real name or birth year in my username?',
    a: 'Only on professional profiles where you intentionally want to be searchable (like LinkedIn or your personal GitHub). For gaming, Reddit, Discord, and general forums, keep real names, birth years, and city codes out of your handle to prevent cross-site doxxing and social engineering.',
  },
  {
    q: 'How can I customize these ideas with my own word or platform rules?',
    a: 'Type a keyword in the Personalize box above to remix any category around your name or hobby, or open our full Username Generator to lock exact character limits for GitHub, X, Discord, Xbox, PlayStation, Twitch, and email aliases.',
  },
] as const

const FORMULAS = [
  {
    n: '01',
    title: 'Color / Texture + Creature',
    body: 'Pair a vivid material or hue with an animal or bird: CobaltFalcon, AmberOtter, SlateHeron.',
  },
  {
    n: '02',
    title: 'Alliterative Pairs',
    body: 'Matching first letters sound effortless and memorable: VelvetViper, SilentSpruce, LunarLancer.',
  },
  {
    n: '03',
    title: 'Root + Craft Suffix (Dev)',
    body: 'Combine a grounded nature/geo root with a crisp 2–5 letter tech suffix: cedar-dev, meridian-labs, quartz-io.',
  },
  {
    n: '04',
    title: 'Coined 6–9 Char Phonetics',
    body: 'Short invented syllables (Velora, Kestrin, Dravon) dodge taken-handle collisions without resorting to digits.',
  },
] as const

const breadcrumbItems = [
  { name: 'Home', url: '/' },
  { name: 'Password Generators', url: '/passwords' },
  { name: 'Username Ideas', url: '/username-ideas' },
]

export default function UsernameIdeasPageClient() {
  const [activeCat, setActiveCat] = useState<UsernameIdeaCategory['id']>('gaming')
  const [keyword, setKeyword] = useState('')
  const [customBatch, setCustomBatch] = useState<string[] | null>(null)
  const [shortlist, setShortlist] = useState<string[]>([])
  const [copiedValue, setCopiedValue] = useState<string | null>(null)
  const [toastMessage, flash] = useToast()

  const category = useMemo(
    () => IDEA_CATEGORIES.find((c) => c.id === activeCat) ?? IDEA_CATEGORIES[0],
    [activeCat],
  )

  const rollBatch = useCallback(
    (cat: UsernameIdeaCategory = category, seed: string = keyword) => {
      const opts: UsernameOptions = {
        ...DEFAULT_USERNAME_OPTIONS,
        ...cat.generatorOptions,
        keyword: seed,
      }
      setCustomBatch(generateUsernameBatch(opts, 16))
    },
    [category, keyword],
  )

  const handleShuffle = useCallback(() => {
    rollBatch(category, keyword)
    flash(`Generated 16 fresh ${category.label.toLowerCase()} ideas`)
  }, [rollBatch, category, keyword, flash])

  useRegenerateHotkey(handleShuffle)

  const displayedIdeas = useMemo(() => {
    if (customBatch) return customBatch
    return [...category.curated]
  }, [customBatch, category])

  const copyIdea = useCallback(
    async (value: string) => {
      try {
        await navigator.clipboard.writeText(value)
        setCopiedValue(value)
        setTimeout(() => setCopiedValue((prev) => (prev === value ? null : prev)), 1300)
        flash(`Copied: ${value}`)
      } catch (err) {
        console.error('Failed to copy:', err)
      }
    },
    [flash],
  )

  const toggleSave = useCallback(
    (value: string) => {
      setShortlist((prev) => {
        if (prev.includes(value)) return prev.filter((item) => item !== value)
        flash(`Saved ${value} to shortlist`)
        return [value, ...prev].slice(0, 24)
      })
    },
    [flash],
  )

  return (
    <GeneratorLayout
      title="Username Ideas"
      description="Browse 95+ curated username ideas across gaming, aesthetic, developer, brandable, and privacy categories — or shuffle unlimited fresh handles personalized with your own keyword."
      breadcrumbItems={breadcrumbItems}
    >
      {/* Interactive Username Ideas Explorer */}
      <section className="glass card unit mb-10">
        <div className="unit-head">
          <h2>Interactive idea explorer</h2>
          <span className="spacer" aria-hidden="true" />
          <div className="flex flex-wrap items-center gap-2">
            <a href="/username-generator" className="btn-sm">
              Full generator →
            </a>
            <button type="button" onClick={handleShuffle} className="btn-dark">
              ↻ Shuffle fresh ideas
            </button>
          </div>
        </div>

        <div className="unit-controls space-y-3">
          {/* Category pills */}
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Idea category">
            {IDEA_CATEGORIES.map((cat) => {
              const active = cat.id === activeCat
              return (
                <button
                  key={cat.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    setActiveCat(cat.id)
                    if (keyword.trim()) {
                      rollBatch(cat, keyword)
                    } else {
                      setCustomBatch(null)
                    }
                  }}
                  className={`min-h-[32px] rounded-[8px] border px-2.5 py-1 text-[12.5px] font-semibold transition-colors ${
                    active
                      ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-foreground)]'
                      : 'border-[var(--border-strong)] bg-[var(--glass-subtle)] text-[var(--body)] hover:border-[var(--accent)] hover:text-[var(--foreground)]'
                  }`}
                >
                  {cat.label}
                </button>
              )
            })}
          </div>

          {/* Personalize with keyword */}
          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor="ideas-keyword" className="text-[13px] font-semibold text-[var(--foreground)]">
              Personalize
            </label>
            <input
              id="ideas-keyword"
              type="text"
              value={keyword}
              maxLength={16}
              onInput={(e) => {
                const next = (e.currentTarget as HTMLInputElement).value
                setKeyword(next)
                if (next.trim()) {
                  rollBatch(category, next)
                } else {
                  setCustomBatch(null)
                }
              }}
              placeholder="Optional word or name (e.g. alex, coffee, luna)"
              className="min-w-[220px] flex-1 rounded-[8px] border border-[var(--border-strong)] bg-[var(--input-bg)] px-3 py-1.5 text-[13px] text-[var(--foreground)] placeholder:text-[var(--muted)] focus:border-[var(--accent)] focus:outline-none"
            />
            {keyword && (
              <button
                type="button"
                onClick={() => {
                  setKeyword('')
                  setCustomBatch(null)
                }}
                className="btn-sm"
              >
                Reset
              </button>
            )}
          </div>

          <p className="text-[12.5px] text-[var(--muted)]">
            <strong className="font-semibold text-[var(--foreground)]">{category.label}:</strong>{' '}
            {category.description}
          </p>
        </div>

        {/* 16 clickable idea chips */}
        <div className="grid grid-cols-1 gap-2 p-4 sm:grid-cols-2">
          {displayedIdeas.map((idea) => {
            const pinned = shortlist.includes(idea)
            const copied = copiedValue === idea
            return (
              <div
                key={idea}
                onClick={() => void copyIdea(idea)}
                className={`group flex cursor-pointer items-center justify-between gap-2 rounded-[10px] border px-3.5 py-2.5 transition-colors ${
                  copied
                    ? 'border-[var(--accent-border)] bg-[var(--accent-soft)]'
                    : 'border-[var(--hairline)] bg-[var(--glass-subtle)] hover:border-[var(--accent-border)] hover:bg-[var(--tint-hover)]'
                }`}
              >
                <code className="min-w-0 truncate font-mono text-[14.5px] text-[var(--foreground)] secret-val">
                  {idea}
                </code>
                <div className="flex shrink-0 items-center gap-1.5">
                  <span className="font-mono text-[11px] text-[var(--muted)]">{idea.length} ch</span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      toggleSave(idea)
                    }}
                    aria-label={pinned ? `Remove ${idea} from shortlist` : `Save ${idea} to shortlist`}
                    className={`grid h-7 w-7 place-items-center rounded-[7px] text-[13px] hover:bg-[var(--tint-neutral)] ${
                      pinned ? 'text-[var(--accent-strong)]' : 'text-[var(--muted)] hover:text-[var(--accent-strong)]'
                    }`}
                  >
                    {pinned ? '★' : '☆'}
                  </button>
                  <span
                    className={`min-w-[52px] text-right text-[12px] font-semibold ${
                      copied ? 'text-[var(--accent-strong)]' : 'text-[var(--muted-foreground)] group-hover:text-[var(--foreground)]'
                    }`}
                  >
                    {copied ? 'Copied ✓' : 'Copy'}
                  </span>
                </div>
              </div>
            )
          })}
        </div>

        {/* Shortlist tray */}
        {shortlist.length > 0 && (
          <div className="border-t border-[var(--hairline)] bg-[var(--accent-soft)] px-5 py-3">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11.5px] font-bold uppercase tracking-[0.06em] text-[var(--accent-strong)]">
                ★ Saved Ideas ({shortlist.length})
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void copyIdea(shortlist.join('\n'))}
                  className="btn-sm"
                >
                  Copy all saved
                </button>
                <button
                  type="button"
                  onClick={() => setShortlist([])}
                  className="text-[12px] font-semibold text-[var(--muted)] hover:text-[var(--foreground)]"
                >
                  Clear
                </button>
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {shortlist.map((saved) => (
                <span
                  key={saved}
                  className="inline-flex items-center gap-1 rounded-[8px] border border-[var(--accent-border)] bg-[var(--glass-lite)] px-2.5 py-1 font-mono text-[12.5px] text-[var(--foreground)]"
                >
                  <button type="button" onClick={() => void copyIdea(saved)} className="hover:text-[var(--accent-strong)]">
                    {saved}
                  </button>
                  <button
                    type="button"
                    aria-label={`Remove ${saved}`}
                    onClick={() => toggleSave(saved)}
                    className="ml-0.5 text-[var(--muted)] hover:text-[var(--danger-text)]"
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          </div>
        )}

        <div className="unit-foot">
          <span>
            Click any idea to copy · <strong>R</strong> shuffles fresh ideas locally
          </span>
          <a href="/username-generator" className="font-semibold text-[var(--link)] hover:underline">
            Check platform rules &amp; customize →
          </a>
        </div>
      </section>

      {/* Curated Category Showcase (indexable static lists for every category) */}
      <section className="mb-10">
        <h2 id="collections" className="mb-1.5 text-[1.45rem] font-bold tracking-[-0.02em] text-[var(--foreground)]">
          Curated username ideas by category
        </h2>
        <p className="mb-5 text-[0.96875rem] leading-relaxed text-[var(--body)]">
          Click any handle below to copy it straight to your clipboard, or load its category into the live generator.
        </p>

        <div className="space-y-4">
          {IDEA_CATEGORIES.map((cat) => (
            <div key={cat.id} className="glass-lite rounded-[16px] p-4 sm:p-5">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-[1.05rem] font-bold text-[var(--foreground)]">{cat.label}</h3>
                  <span className="tag">{cat.tagline}</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setActiveCat(cat.id)
                    rollBatch(cat, keyword)
                    document.getElementById('generator')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                  }}
                  className="text-[12.5px] font-semibold text-[var(--link)] hover:underline"
                >
                  Generate more ↑
                </button>
              </div>
              <p className="mb-3 text-[0.875rem] text-[var(--muted)]">{cat.description}</p>
              <div className="flex flex-wrap gap-1.5">
                {cat.curated.map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => void copyIdea(item)}
                    className="rounded-[8px] border border-[var(--border-strong)] bg-[var(--input-bg)] px-2.5 py-1 font-mono text-[12.5px] text-[var(--foreground)] transition-colors hover:border-[var(--accent)] hover:text-[var(--accent-strong)]"
                  >
                    {item}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Formulas for creating great handles */}
      <section className="mb-10">
        <h2 id="formulas" className="mb-1.5 text-[1.45rem] font-bold tracking-[-0.02em] text-[var(--foreground)]">
          4 formulas for memorable, available usernames
        </h2>
        <p className="mb-4 text-[0.96875rem] leading-relaxed text-[var(--body)]">
          When your first choice is taken, use one of these patterns instead of tacking on a birth year or random string of digits.
        </p>
        <div className="steps">
          {FORMULAS.map((f) => (
            <div key={f.n} className="glass-lite step">
              <div className="step-n">{f.n}</div>
              <strong>{f.title}</strong>
              <small>{f.body}</small>
            </div>
          ))}
        </div>
      </section>

      {/* FAQ */}
      <section className="mb-8">
        <h2 id="faq" className="mb-1.5 text-[1.45rem] font-bold tracking-[-0.02em] text-[var(--foreground)]">
          Frequently asked questions
        </h2>
        <div className="glass card px-5 py-2">
          <div className="guide-faq !my-0">
            {IDEAS_FAQS.map((item, idx) => (
              <details key={item.q} open={idx === 0}>
                <summary>{item.q}</summary>
                <p>{item.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* Related tools */}
      <div className="related">
        <div className="related-grid three-up">
          <a className="glass-lite" href="/username-generator">
            <strong>Full Username Generator →</strong>
            <small>Lock GitHub, Discord, X, Xbox &amp; email alias rules</small>
          </a>
          <a className="glass-lite" href="/password">
            <strong>Random Password Generator →</strong>
            <small>Pair your new handle with a unique 16+ char password</small>
          </a>
          <a className="glass-lite" href="/gaming-password">
            <strong>Gaming Password Generator →</strong>
            <small>Strong passwords for Xbox, PlayStation &amp; Steam</small>
          </a>
        </div>
      </div>

      <Toast message={toastMessage} />
    </GeneratorLayout>
  )
}
