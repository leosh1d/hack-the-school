import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Plugin } from 'vite'
import { parseActivityQuery, type ActivityQuery } from '../src/activityConversation.ts'
import { activitySearchPath, retrieveConversationCandidates } from '../src/activitySearch.ts'
import { loadNavigatorCourses, type NavigatorCourse } from '../src/studentNavigator.ts'
import { requestActivityModel, type ModelProviderSettings } from './activityModel.ts'

type ModelSettings = ModelProviderSettings & { loadCourses?: () => Promise<readonly NavigatorCourse[]> }
const maximumBodyBytes = 8192

export async function answerActivityQuestion(query: ActivityQuery, settings: ModelSettings) {
  if (!settings.apiKey) return null
  const courses = await (settings.loadCourses ?? loadNavigatorCourses)().catch(() => [])
  return requestActivityModel(query, retrieveConversationCandidates(query.question, courses, query.previousSourceIds), settings)
}

async function readQuery(request: IncomingMessage) {
  if (Number(request.headers['content-length']) > maximumBodyBytes) {
    request.resume()
    return null
  }
  try {
    let total = 0
    const chunks: Buffer[] = []
    for await (const chunk of request.iterator({ destroyOnReturn: false })) {
      const bytes = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
      total += bytes.length
      if (total > maximumBodyBytes) {
        request.resume()
        return null
      }
      chunks.push(bytes)
    }
    return parseActivityQuery(JSON.parse(Buffer.concat(chunks).toString('utf8'))) ?? null
  } catch {
    return null
  }
}

function respond(response: ServerResponse, status: number, body: object) {
  response.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' })
  response.end(JSON.stringify(body))
}

export function activitySearchPlugin(settings: ModelSettings): Plugin {
  async function handle(request: IncomingMessage, response: ServerResponse) {
    if (request.method !== 'POST') {
      response.setHeader('allow', 'POST')
      respond(response, 405, { error: 'method' })
      return
    }
    if (request.headers['sec-fetch-site'] === 'cross-site' || request.headers['content-type']?.split(';')[0] !== 'application/json') {
      respond(response, 415, { error: 'content-type' })
      return
    }
    const query = await readQuery(request)
    if (!query) {
      respond(response, 400, { error: 'question' })
      return
    }
    const answer = await answerActivityQuestion(query, settings)
    if (answer) respond(response, 200, answer)
    else respond(response, 503, { error: 'unavailable' })
  }

  function middleware(request: IncomingMessage, response: ServerResponse, next: () => void) {
    if (request.url?.split('?')[0] !== activitySearchPath) return next()
    void handle(request, response)
  }

  return {
    name: 'activity-search',
    configureServer(server) { server.middlewares.use(middleware) },
    configurePreviewServer(server) { server.middlewares.use(middleware) },
  }
}
