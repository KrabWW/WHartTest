export interface WorkbenchResponseState {
  status: number | null
  time: number | null
  size: number | null
  data: any
  request: any
  response: any
  validation_results: any
  extracted_variables: any
}

type InterfaceLike = {
  id?: number
  method?: string | null
  url?: string | null
  name?: string | null
  module?: unknown
  params?: unknown
  headers?: unknown
  body?: unknown
  setup_hooks?: unknown
  teardown_hooks?: unknown
  extract?: unknown
  validators?: unknown
}

type TabLike = {
  interfaceId?: number
  method?: string | null
  url?: string | null
  name?: string | null
  module?: unknown
  params?: unknown
  headers?: unknown
  body?: unknown
  setupHooks?: unknown
  teardownHooks?: unknown
  extractRules?: unknown
  assertRules?: unknown
}

const DEFAULT_NEW_NAMES = new Set(['', 'New request', '新请求', '新接口'])

export function normalizeWorkbenchDebugResult(data: any): WorkbenchResponseState {
  const response = data?.response ?? {}
  const status = response.status_code ?? data?.status_code ?? null
  const contentSize = response.content_size ?? response.size ?? inferContentSize(response.content)

  return {
    status,
    time: data?.elapsed ?? data?.duration ?? null,
    size: contentSize,
    data,
    request: data?.request ?? null,
    response,
    validation_results: data?.validation_results ?? [],
    extracted_variables: data?.extracted_variables ?? {},
  }
}

export function normalizeWorkbenchDebugError(error: any): WorkbenchResponseState {
  const status = error?.response?.status ?? error?.status ?? null
  const message = extractReadableError(error)
  const data = {
    success: false,
    message,
    response: {
      status_code: status,
      headers: error?.response?.headers ?? {},
      content: { detail: message },
    },
  }

  return {
    status,
    time: null,
    size: inferContentSize(message),
    data,
    request: null,
    response: data.response,
    validation_results: [],
    extracted_variables: {},
  }
}

export function hasWorkbenchRequestChanges(tab: TabLike | undefined, source: InterfaceLike | undefined): boolean {
  if (!tab) {
    return false
  }

  if (!source) {
    return hasNewRequestContent(tab)
  }

  return !(
    normalizeString(tab.method, 'GET') === normalizeString(source.method, 'GET') &&
    normalizeString(tab.url) === normalizeString(source.url) &&
    normalizeString(tab.name) === normalizeString(source.name) &&
    normalizeModuleId(tab.module) === normalizeModuleId(source.module) &&
    deepEqual(tab.params, source.params ?? []) &&
    deepEqual(tab.headers, source.headers ?? []) &&
    deepEqual(tab.body, source.body ?? { type: 'none', content: null }) &&
    deepEqual(tab.setupHooks, source.setup_hooks ?? []) &&
    deepEqual(tab.teardownHooks, source.teardown_hooks ?? []) &&
    deepEqual(tab.extractRules, source.extract ?? {}) &&
    deepEqual(tab.assertRules, source.validators ?? [])
  )
}

function hasNewRequestContent(tab: TabLike): boolean {
  return (
    normalizeString(tab.method, 'GET') !== 'GET' ||
    normalizeString(tab.url) !== '' ||
    !DEFAULT_NEW_NAMES.has(normalizeString(tab.name)) ||
    hasMeaningfulCollection(tab.params) ||
    hasMeaningfulCollection(tab.headers) ||
    hasMeaningfulBody(tab.body) ||
    hasMeaningfulCollection(tab.setupHooks) ||
    hasMeaningfulCollection(tab.teardownHooks) ||
    hasMeaningfulObject(tab.extractRules) ||
    hasMeaningfulCollection(tab.assertRules)
  )
}

function normalizeString(value: unknown, fallback = ''): string {
  if (value === null || value === undefined) {
    return fallback
  }
  return String(value).trim()
}

function normalizeModuleId(moduleValue: unknown): number | undefined {
  if (typeof moduleValue === 'object' && moduleValue !== null) {
    if ('id' in moduleValue) {
      return normalizeModuleId((moduleValue as { id?: unknown }).id)
    }
    if ('value' in moduleValue) {
      return normalizeModuleId((moduleValue as { value?: unknown }).value)
    }
  }

  const moduleId = Number(moduleValue)
  return Number.isFinite(moduleId) && moduleId > 0 ? moduleId : undefined
}

function hasMeaningfulCollection(value: unknown): boolean {
  if (!Array.isArray(value)) {
    return false
  }
  return value.some(item => {
    if (typeof item === 'object' && item !== null) {
      return Object.values(item).some(part => part !== '' && part !== null && part !== undefined)
    }
    return item !== '' && item !== null && item !== undefined
  })
}

function hasMeaningfulObject(value: unknown): boolean {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return false
  }
  return Object.keys(value).length > 0
}

function hasMeaningfulBody(value: unknown): boolean {
  if (!value || typeof value !== 'object') {
    return false
  }
  const body = value as { type?: unknown; content?: unknown }
  if (normalizeString(body.type, 'none') === 'none') {
    return false
  }
  if (Array.isArray(body.content)) {
    return hasMeaningfulCollection(body.content)
  }
  return body.content !== '' && body.content !== null && body.content !== undefined
}

function deepEqual(left: unknown, right: unknown): boolean {
  return JSON.stringify(canonicalize(left)) === JSON.stringify(canonicalize(right))
}

function canonicalize(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value
      .filter(item => item !== undefined)
      .map(canonicalize)
  }

  if (value && typeof value === 'object') {
    return Object.keys(value as Record<string, unknown>)
      .sort()
      .reduce<Record<string, unknown>>((acc, key) => {
        const item = (value as Record<string, unknown>)[key]
        if (item !== undefined) {
          acc[key] = canonicalize(item)
        }
        return acc
      }, {})
  }

  return value ?? null
}

function inferContentSize(content: unknown): number | null {
  if (content === null || content === undefined) {
    return null
  }
  if (typeof content === 'string') {
    return content.length
  }
  try {
    return JSON.stringify(content).length
  } catch {
    return String(content).length
  }
}

function extractReadableError(error: any): string {
  const payload = error?.response?.data ?? error?.data

  if (typeof payload === 'string' && payload.trim()) {
    return payload
  }

  if (payload && typeof payload === 'object') {
    const direct = payload.error ?? payload.message ?? payload.detail
    if (direct) {
      return formatErrorValue(direct)
    }
    if (payload.errors) {
      return formatErrorValue(payload.errors)
    }
  }

  if (error?.message) {
    return String(error.message)
  }

  return '请求执行失败'
}

function formatErrorValue(value: unknown): string {
  if (typeof value === 'string') {
    return value
  }
  try {
    return JSON.stringify(value)
  } catch {
    return String(value)
  }
}
