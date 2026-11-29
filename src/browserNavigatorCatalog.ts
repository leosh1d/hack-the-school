import { hseCatalogPath, type NavigatorCatalog } from './navigatorCatalog.ts'
import { loadNavigatorCourses } from './studentNavigator.ts'

let catalogPromise: Promise<NavigatorCatalog> | undefined

async function loadCatalog(): Promise<NavigatorCatalog> {
  if (import.meta.env.MODE !== 'test') {
    try {
      const response = await fetch(hseCatalogPath)
      if (response.ok && response.status !== 204) {
        const catalog = await response.json() as NavigatorCatalog
        if (catalog?.source && Array.isArray(catalog.courses) && catalog.courses.length) return catalog
      }
    } catch {
      // Static builds can use the official courses shipped with the prototype.
    }
  }
  return { courses: await loadNavigatorCourses() }
}

export function loadBrowserNavigatorCatalog() {
  return catalogPromise ??= loadCatalog()
}
