import { readFile, stat } from 'node:fs/promises'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { join } from 'node:path'
import type { Plugin } from 'vite'
import {
  hseCatalogPath, mergeNavigatorCatalog, orderCatalogCourses, parseLocalCatalog, parseLocalReasons,
  parseLocalTeacherPortraits, type NavigatorCatalog,
} from '../src/navigatorCatalog.ts'
import { loadNavigatorCourses } from '../src/studentNavigator.ts'

const maximumFileBytes = 128 * 1024 * 1024

export function createLocalCatalogStore(root: string) {
  const fileCache = new Map<string, { signature: string; data: unknown }>()
  let bundled: ReturnType<typeof loadNavigatorCourses> | undefined
  let current: { snapshot: unknown; reasons: unknown; portraits: unknown; catalog: NavigatorCatalog } | undefined

  async function readSnapshot(name: string): Promise<unknown> {
    const path = join(root, '.local', name)
    try {
      const info = await stat(path)
      if (!info.isFile() || info.size > maximumFileBytes) return
      const signature = `${info.ino}:${info.mtimeMs}:${info.size}`
      const cached = fileCache.get(path)
      if (cached?.signature === signature) return cached.data
      const data: unknown = JSON.parse(await readFile(path, 'utf8'))
      fileCache.set(path, { signature, data })
      return data
    } catch {
      fileCache.delete(path)
    }
  }

  return async () => {
    const [courses, snapshot, reasons, portraits] = await Promise.all([
      bundled ??= loadNavigatorCourses(),
      readSnapshot('hse-catalog.json'),
      readSnapshot('hse-course-reasons.json'),
      readSnapshot('hse-teacher-portraits.json'),
    ])
    if (current && current.snapshot === snapshot && current.reasons === reasons && current.portraits === portraits) return current.catalog
    const catalog = mergeNavigatorCatalog(courses, parseLocalCatalog(snapshot), parseLocalReasons(reasons), parseLocalTeacherPortraits(portraits))
    current = { snapshot, reasons, portraits, catalog }
    return catalog
  }
}

export function localHseCatalogPlugin(loadCatalog: () => Promise<NavigatorCatalog>): Plugin {
  async function handle(request: IncomingMessage, response: ServerResponse) {
    const address = request.socket.remoteAddress
    if (!address || !['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(address)
      || request.headers['sec-fetch-site'] === 'cross-site') {
      response.writeHead(403).end()
      return
    }
    if (request.method !== 'GET') {
      response.writeHead(405, { allow: 'GET' }).end()
      return
    }
    try {
      const catalog = await loadCatalog()
      if (!catalog.source) {
        response.writeHead(204, { 'cache-control': 'no-store' }).end()
        return
      }
      const firstTwenty = new URLSearchParams(request.url?.split('?')[1]).get('first') === '20'
      const payload = firstTwenty
        ? { ...catalog, courses: orderCatalogCourses(catalog, { about: '', goals: '' }).slice(0, 20) }
        : catalog
      response.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' })
      response.end(JSON.stringify(payload))
    } catch {
      response.writeHead(503, { 'cache-control': 'no-store' }).end()
    }
  }

  function middleware(request: IncomingMessage, response: ServerResponse, next: () => void) {
    if (request.url?.split('?')[0] !== hseCatalogPath) return next()
    void handle(request, response)
  }

  return {
    name: 'local-hse-catalog',
    configureServer(server) { server.middlewares.use(middleware) },
    configurePreviewServer(server) { server.middlewares.use(middleware) },
  }
}
