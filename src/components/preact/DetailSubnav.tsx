import { BreadcrumbSchema } from './BreadcrumbSchema'

export interface DetailSubnavProps {
  items: Array<{ name: string; url: string }>
  trailing?: string
}

export function DetailSubnav({ items, trailing }: DetailSubnavProps) {
  return (
    <div className="detail-subnav crumb">
      <BreadcrumbSchema items={items} />
      <div className="page-container flex min-h-9 items-center justify-between gap-4">
        <nav aria-label="Breadcrumb" className="flex min-w-0 flex-wrap items-center gap-2 text-[13.5px] text-[var(--muted)]">
          {items.map((item, index) => {
            const isLast = index === items.length - 1
            return (
              <span key={`${item.url}-${item.name}`} className="flex min-w-0 items-center gap-2">
                {index > 0 && (
                  <span aria-hidden="true" className="select-none text-[var(--faint)]">
                    ›
                  </span>
                )}
                {isLast ? (
                  <span aria-current="page" className="truncate font-medium text-[var(--foreground)]">
                    {item.name}
                  </span>
                ) : (
                  <a href={item.url} className="whitespace-nowrap transition-colors hover:text-[var(--accent-strong)]">
                    {item.name}
                  </a>
                )}
              </span>
            )
          })}
        </nav>
        {trailing && <span className="shrink-0 text-[13px] text-[var(--muted)]">{trailing}</span>}
      </div>
    </div>
  )
}
