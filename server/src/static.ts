// The built app (`app/dist`): its files, and `index.html` for each app route (the SPA fallback).
// A path never leaves the folder, also through a link.
import { readFile, realpath, stat } from 'node:fs/promises'
import { extname, join, resolve, sep } from 'node:path'

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.txt': 'text/plain; charset=utf-8',
  '.wasm': 'application/wasm',
  '.webmanifest': 'application/manifest+json',
}

/** The file of `root` for a URL path, or null. A folder gives its `index.html`. */
async function fileOf(root: string, pathname: string): Promise<string | null> {
  let path: string
  try {
    path = decodeURIComponent(pathname)
  } catch {
    return null
  }
  if (path.includes('\0') || path.includes('\\')) return null
  let file = resolve(root, `.${path}`)
  if (file !== root && !file.startsWith(root + sep)) return null
  try {
    if ((await stat(file)).isDirectory()) file = join(file, 'index.html')
    const real = await realpath(file)
    const realRoot = await realpath(root)
    if (!real.startsWith(realRoot + sep)) return null
    return (await stat(real)).isFile() ? real : null
  } catch {
    return null
  }
}

/** Serves the app of `root`. Null when the request is not for the app (not a GET or HEAD). */
export async function serveApp(root: string, request: Request): Promise<Response | null> {
  if (request.method !== 'GET' && request.method !== 'HEAD') return null
  const absolute = resolve(root)
  const { pathname } = new URL(request.url)
  let file = await fileOf(absolute, pathname)
  let fallback = false
  // An app route (no file extension) gets index.html, so the router of the app can show it.
  if (file === null && extname(pathname) === '') {
    file = await fileOf(absolute, '/index.html')
    fallback = true
  }
  if (file === null) {
    if (fallback)
      return new Response('The app is not built. Run `npm run build` in app/, or set KB_APP_DIST.\n', {
        status: 404,
        headers: { 'content-type': 'text/plain; charset=utf-8' },
      })
    return new Response('Not found\n', { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8' } })
  }
  const body = await readFile(file)
  // The build puts a hash in the name of each file in assets/, so they can stay in a cache.
  const hashed = !fallback && /\/assets\//.test(pathname)
  return new Response(request.method === 'HEAD' ? null : new Uint8Array(body), {
    headers: {
      'content-type': TYPES[extname(file).toLowerCase()] ?? 'application/octet-stream',
      'content-length': String(body.length),
      'cache-control': hashed ? 'public, max-age=31536000, immutable' : 'no-cache',
      'x-content-type-options': 'nosniff',
    },
  })
}
