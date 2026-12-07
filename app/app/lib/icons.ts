// The icons of the workspace, for the Joinery `Icon` (a 24-unit grid, as lucide). They are drawn
// here, so the app needs no icon package.
import type { IconNode } from '@ember-joinery/ember/components/icon'

export const PAGES: IconNode = [
  ['path', { d: 'M6 2h8l4 4v16H6z' }],
  ['path', { d: 'M14 2v4h4M9 12h6M9 16h6' }],
]
export const COMMENTS: IconNode = [['path', { d: 'M3 4h18v12H10l-5 4v-4H3z' }]]
export const NOTES: IconNode = [
  ['path', { d: 'M5 3h14v18H5z' }],
  ['path', { d: 'M9 8h6M9 12h6M9 16h3' }],
]
export const PANEL_LEFT: IconNode = [
  ['rect', { x: 3, y: 4, width: 18, height: 16, rx: 2 }],
  ['path', { d: 'M9 4v16' }],
]
export const PANEL_RIGHT: IconNode = [
  ['rect', { x: 3, y: 4, width: 18, height: 16, rx: 2 }],
  ['path', { d: 'M15 4v16' }],
]
export const MOON: IconNode = [
  ['path', { d: 'M20 14.5A8.5 8.5 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z' }],
]
export const SUN: IconNode = [
  ['circle', { cx: 12, cy: 12, r: 4 }],
  [
    'path',
    { d: 'M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5 19 19M5 19l1.5-1.5M17.5 6.5 19 5' },
  ],
]
export const CHEVRON: IconNode = [['path', { d: 'm6 9 6 6 6-6' }]]
