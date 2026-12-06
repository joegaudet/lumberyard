// Skillsaw pages for the tests of the index of a repo (WI-4): the parts that `skillsaw tree` reads.

export interface PageSpec {
  title: string
  status?: string
  state?: string
  owner?: string
  /** `dd[data-meta=created]`. */
  created?: string
  /** Relative links in a meta cell: the pages that this page builds on. */
  cites?: string[]
  /** The URL of a tracker project. */
  project?: string
  lead?: string
  /** The sections of `main.sheet`, each with its id and h2. */
  sections?: [string, string][]
  /** The rows of the changelog: date, author, change. */
  changes?: [string, string, string][]
  /** Leave out the status cell: the page is not a Skillsaw page. */
  noStatus?: boolean
}

const esc = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

/** The HTML of a Skillsaw page. */
export function pageHtml(spec: PageSpec): string {
  const cell = (label: string, attrs: string, html: string) =>
    `<div><dt>${label}</dt><dd ${attrs}>${html}</dd></div>`
  const link = (href: string) => `<a href="${esc(href)}">${esc(href)}</a>`
  const meta = [
    spec.noStatus
      ? ''
      : cell(
          'Status',
          `data-meta="status" data-status="${esc(spec.state ?? 'draft')}"`,
          `<span class="tag">${esc(spec.status ?? 'Draft')}</span>`,
        ),
    cell('Owner', 'data-meta="owner"', esc(spec.owner ?? 'Ana')),
    spec.created ? cell('Created', 'data-meta="created"', spec.created) : '',
    spec.cites?.length
      ? cell('Builds on', 'data-meta="builds-on"', spec.cites.map(link).join(', '))
      : '',
    spec.project
      ? cell('Project', 'data-meta="tracker" data-tracker="project"', link(spec.project))
      : '',
  ].join('\n')
  const sections = (spec.sections ?? [['summary', 'Summary']])
    .map(([id, h2]) => `<section id="${id}"><h2>${esc(h2)}</h2><p>The ${esc(h2)}.</p></section>`)
    .join('\n')
  const changes = (spec.changes ?? [])
    .map(
      ([date, author, change]) => `<tr><td>${date}</td><td>${author}</td><td>${change}</td></tr>`,
    )
    .join('')
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>${esc(spec.title)}</title></head>
<body><main class="sheet">
<h1>${esc(spec.title)}</h1>
${spec.lead ? `<p class="lead">${esc(spec.lead)}</p>` : ''}
<dl class="meta">
${meta}
</dl>
${sections}
<section id="changelog"><h2>Changelog</h2>
<table><tr><th>Date</th><th>By</th><th>Change</th></tr>${changes}</table></section>
</main></body></html>
`
}
