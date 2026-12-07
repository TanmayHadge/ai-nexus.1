import type { ServerResponse } from 'node:http'
import { defineConfig, loadEnv, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

const MODEL_SLUGS = new Set([
  'z-ai/glm-5.3-flash',
  'moonshotai/kimi-k3.1-pro',
  'mistralai/mistral-large-4-1t-a52b',
  'minimaxai/minimax-m3.1-flash',
])

interface AiKeyConfig {
  keys: string[]
  modelKeys: Record<string, string | undefined>
}

function getOrderedKeys(config: AiKeyConfig, model: string): string[] {
  const preferred = config.modelKeys[model]?.trim()
  const ordered: string[] = []
  if (preferred) ordered.push(preferred)
  for (const key of config.keys) {
    if (!ordered.includes(key)) ordered.push(key)
  }
  return ordered
}

function sendJson(res: ServerResponse, status: number, body: unknown) {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.end(JSON.stringify(body))
}

function createAiApiPlugin(keyConfig: AiKeyConfig): Plugin {
  const { keys } = keyConfig
  return {
    name: 'ai-nexus-server-side-ai-api',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const pathname = new URL(req.url ?? '/', 'http://localhost').pathname

        if (pathname === '/api/ai/status') {
          if (req.method !== 'GET') {
            sendJson(res, 405, { error: 'Method not allowed' })
            return
          }
          sendJson(res, 200, { keyCount: keys.length })
          return
        }

        if (pathname !== '/api/ai/chat/completions') {
          next()
          return
        }
        if (req.method !== 'POST') {
          sendJson(res, 405, { error: 'Method not allowed' })
          return
        }
        if (!req.headers['content-type']?.includes('application/json')) {
          sendJson(res, 415, { error: 'Expected application/json' })
          return
        }
        if (keys.length === 0) {
          sendJson(res, 503, { error: 'No NVIDIA API keys are configured on the server.' })
          return
        }

        try {
          const chunks: Buffer[] = []
          let size = 0
          for await (const chunk of req) {
            size += chunk.length
            if (size > 1_000_000) {
              sendJson(res, 413, { error: 'Request body is too large.' })
              return
            }
            chunks.push(Buffer.from(chunk))
          }

          const payload: unknown = JSON.parse(Buffer.concat(chunks).toString('utf8'))
          if (
            typeof payload !== 'object' ||
            payload === null ||
            !('model' in payload) ||
            typeof payload.model !== 'string' ||
            !MODEL_SLUGS.has(payload.model) ||
            !('messages' in payload) ||
            !Array.isArray(payload.messages) ||
            !payload.messages.every((message) =>
              typeof message === 'object' &&
              message !== null &&
              'role' in message &&
              ['system', 'user', 'assistant'].includes(String(message.role)) &&
              'content' in message &&
              typeof message.content === 'string'
            ) ||
            !('max_tokens' in payload) ||
            typeof payload.max_tokens !== 'number' ||
            !Number.isInteger(payload.max_tokens) ||
            payload.max_tokens < 1 ||
            payload.max_tokens > 8192
          ) {
            sendJson(res, 400, { error: 'Invalid AI request payload.' })
            return
          }

          const isStream = 'stream' in payload && payload.stream === true
          const reasoningEffort =
            'reasoning_effort' in payload &&
            ['low', 'medium', 'high'].includes(String(payload.reasoning_effort))
              ? String(payload.reasoning_effort)
              : undefined

          const upstreamPayload: Record<string, unknown> = {
            model: payload.model,
            messages: payload.messages,
            max_tokens: payload.max_tokens,
            temperature: 'temperature' in payload && typeof payload.temperature === 'number'
              ? payload.temperature
              : 0.7,
            stream: isStream,
          }
          if (reasoningEffort) {
            upstreamPayload.reasoning_effort = reasoningEffort
          }
          const requestBody = JSON.stringify(upstreamPayload)
          let lastStatus = 502
          let lastError = 'All configured NVIDIA API keys failed.'

          const candidateKeys = getOrderedKeys(keyConfig, payload.model)
          for (const key of candidateKeys) {
            const controller = new AbortController()
            let timeout = setTimeout(() => controller.abort(), 35_000)
            const onClientClose = () => {
              if (!res.writableEnded) controller.abort()
            }
            res.on('close', onClientClose)
            try {
              const upstream = await fetch('https://integrate.api.nvidia.com/v1/chat/completions', {
                method: 'POST',
                signal: controller.signal,
                headers: {
                  'Authorization': `Bearer ${key}`,
                  'Content-Type': 'application/json',
                  'Accept': isStream ? 'text/event-stream' : 'application/json',
                },
                body: requestBody,
              })
              clearTimeout(timeout)
              if (upstream.ok) {
                if (isStream && upstream.body) {
                  res.statusCode = upstream.status
                  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8')
                  res.setHeader('Cache-Control', 'no-cache')
                  res.setHeader('Connection', 'keep-alive')
                  const reader = upstream.body.getReader()
                  try {
                    while (true) {
                      timeout = setTimeout(() => controller.abort(), 45_000)
                      const { done, value } = await reader.read()
                      clearTimeout(timeout)
                      if (done) break
                      if (value) res.write(Buffer.from(value))
                    }
                  } finally {
                    clearTimeout(timeout)
                    res.off('close', onClientClose)
                  }
                  res.end()
                  return
                }
                res.off('close', onClientClose)
                res.statusCode = upstream.status
                res.setHeader('Content-Type', 'application/json; charset=utf-8')
                res.end(await upstream.text())
                return
              }
              res.off('close', onClientClose)
              lastStatus = upstream.status
              lastError = (await upstream.text()).slice(0, 500) || `NVIDIA API error ${upstream.status}`
              if (![401, 403, 429, 500, 502, 503, 504].includes(upstream.status)) {
                break
              }
            } catch (error) {
              clearTimeout(timeout)
              res.off('close', onClientClose)
              if (res.headersSent) {
                if (!res.writableEnded) res.end()
                return
              }
              if (error instanceof Error && error.name === 'AbortError') {
                lastStatus = 504
                lastError = `Upstream model (${payload.model}) timed out waiting for a response.`
                break
              }
              lastStatus = 502
              lastError = error instanceof Error ? error.message : 'NVIDIA API request failed.'
            }
          }

          console.error(`[AI proxy] NVIDIA request failed (${lastStatus}): ${lastError}`)
          sendJson(res, lastStatus, { error: lastError })
        } catch (error) {
          if (error instanceof SyntaxError) {
            sendJson(res, 400, { error: 'Request body must be valid JSON.' })
            return
          }
          console.error('[AI proxy] Failed to process request:', error)
          sendJson(res, 500, { error: 'Unable to process AI request.' })
        }
      })
    },
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const modelKeys: Record<string, string | undefined> = {
    'z-ai/glm-5.3-flash': env.NVIDIA_API_KEY_1,
    'moonshotai/kimi-k3.1-pro': env.NVIDIA_API_KEY_2,
    'mistralai/mistral-large-4-1t-a52b': env.NVIDIA_API_KEY_3,
    'minimaxai/minimax-m3.1-flash': env.NVIDIA_API_KEY_4,
  }
  const keys = Array.from(
    new Set(
      [
        env.NVIDIA_API_KEY_1,
        env.NVIDIA_API_KEY_2,
        env.NVIDIA_API_KEY_3,
        env.NVIDIA_API_KEY_4,
      ]
        .map((key) => key?.trim())
        .filter((key): key is string => Boolean(key))
    )
  )

  return {
    plugins: [
      react(),
      tailwindcss(),
      createAiApiPlugin({ keys, modelKeys }),
    ],
    optimizeDeps: {
      exclude: ['pdfjs-dist'],
    },
  }
})
