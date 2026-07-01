export type AssertionValueType = 'string' | 'number' | 'boolean' | 'null' | 'json'

export type AssertionOperator =
  | 'eq'
  | 'ne'
  | 'gt'
  | 'ge'
  | 'lt'
  | 'le'
  | 'contains'
  | 'contained_by'
  | 'startswith'
  | 'endswith'
  | 'regex_match'
  | 'str_eq'
  | 'length_equal'
  | 'length_greater_than'
  | 'length_less_than'
  | 'length_greater_or_equals'
  | 'length_less_or_equals'
  | 'type_match'

export interface WorkbenchAssertionSuggestion {
  field_path: string
  operator: AssertionOperator
  expected_value: unknown
  value_type: AssertionValueType
  reason: string
  source?: 'ai' | 'fallback'
}

export interface WorkbenchAssertionContext {
  request: {
    interfaceId?: number
    name?: string
    method?: string
    url?: string
    module?: unknown
  }
  params?: unknown
  headers?: unknown
  body?: unknown
  setupHooks?: unknown
  teardownHooks?: unknown
  extract?: unknown
  validators?: unknown
  response?: unknown
}

const MASKED = '***MASKED***'
const SUPPORTED_OPERATORS = new Set<AssertionOperator>([
  'eq',
  'ne',
  'gt',
  'ge',
  'lt',
  'le',
  'contains',
  'contained_by',
  'startswith',
  'endswith',
  'regex_match',
  'str_eq',
  'length_equal',
  'length_greater_than',
  'length_less_than',
  'length_greater_or_equals',
  'length_less_or_equals',
  'type_match',
])

const OPERATOR_ALIASES: Record<string, AssertionOperator> = {
  equal: 'eq',
  equals: 'eq',
  not_equal: 'ne',
  greater_than: 'gt',
  greater_or_equal: 'ge',
  less_than: 'lt',
  less_or_equal: 'le',
  regex: 'regex_match',
}

const SUPPORTED_VALUE_TYPES = new Set<AssertionValueType>([
  'string',
  'number',
  'boolean',
  'null',
  'json',
])

export function maskSensitiveWorkbenchContext<T>(value: T): T {
  return maskSensitiveValue(value, '') as T
}

export function normalizeAssertionSuggestions(input: unknown): WorkbenchAssertionSuggestion[] {
  const suggestions = Array.isArray(input)
    ? input
    : Array.isArray((input as any)?.suggestions)
      ? (input as any).suggestions
      : []

  const seen = new Set<string>()
  const normalized: WorkbenchAssertionSuggestion[] = []

  for (const raw of suggestions) {
    if (!raw || typeof raw !== 'object') {
      continue
    }

    const fieldPath = String((raw as any).field_path ?? '').trim()
    const operator = normalizeOperator((raw as any).operator)
    const hasExpectedValue = Object.prototype.hasOwnProperty.call(raw, 'expected_value')
    const expectedValue = hasExpectedValue ? (raw as any).expected_value : undefined
    const valueType = normalizeValueType((raw as any).value_type, expectedValue)
    const reason = String((raw as any).reason ?? '').trim()

    if (!fieldPath || !operator || !valueType || !reason) {
      continue
    }

    if (!hasExpectedValue && valueType !== 'null') {
      continue
    }

    const suggestion: WorkbenchAssertionSuggestion = {
      field_path: fieldPath,
      operator,
      expected_value: coerceExpectedValue(expectedValue, valueType),
      value_type: valueType,
      reason: reason.slice(0, 240),
      source: (raw as any).source === 'fallback' ? 'fallback' : 'ai',
    }

    const key = JSON.stringify([
      suggestion.field_path,
      suggestion.operator,
      suggestion.expected_value,
    ])

    if (!seen.has(key)) {
      seen.add(key)
      normalized.push(suggestion)
    }
  }

  return normalized
}

export function extractAssertionSuggestionsFromText(text: string): WorkbenchAssertionSuggestion[] {
  for (const candidate of getJsonCandidates(text)) {
    try {
      return normalizeAssertionSuggestions(JSON.parse(candidate))
    } catch {
      // Try the next candidate.
    }
  }

  return []
}

export function assertionSuggestionsToValidators(
  suggestions: WorkbenchAssertionSuggestion[],
): Array<Record<string, [string, unknown]>> {
  return normalizeAssertionSuggestions(suggestions).map(suggestion => ({
    [suggestion.operator]: [suggestion.field_path, suggestion.expected_value],
  }))
}

export function buildAssertionSuggestionPrompt(context: WorkbenchAssertionContext): string {
  return [
    'You are helping create API test assertions for WHartTest.',
    'Return JSON only. Do not include markdown, prose, or secrets.',
    'The response must match this shape:',
    '{"suggestions":[{"field_path":"status_code","operator":"eq","expected_value":200,"value_type":"number","reason":"why this assertion is stable"}]}',
    `Operators allowed: ${Array.from(SUPPORTED_OPERATORS).join(', ')}.`,
    'Use HttpRunner/JMESPath field paths such as status_code, headers."Content-Type", body.code, body.data.id.',
    'Prefer stable assertions over volatile identifiers or timestamps. Avoid asserting masked values.',
    'Context JSON:',
    JSON.stringify(maskSensitiveWorkbenchContext(context), null, 2),
  ].join('\n')
}

export function generateFallbackAssertionSuggestions(
  context: WorkbenchAssertionContext,
): WorkbenchAssertionSuggestion[] {
  const response = extractResponseLike(context.response)
  const content = response?.content ?? response?.body ?? response?.data
  const suggestions: WorkbenchAssertionSuggestion[] = []

  const statusCode = typeof response?.status_code === 'number'
    ? response.status_code
    : typeof (context.response as any)?.status === 'number'
      ? (context.response as any).status
      : null

  if (statusCode !== null) {
    suggestions.push({
      field_path: 'status_code',
      operator: 'eq',
      expected_value: statusCode,
      value_type: 'number',
      reason: 'Use the latest successful response status as the baseline assertion.',
      source: 'fallback',
    })
  }

  if (content && typeof content === 'object') {
    const objectContent = content as Record<string, unknown>
    addValueSuggestion(suggestions, 'body.code', objectContent.code)
    addValueSuggestion(suggestions, 'body.success', objectContent.success)

    const data = objectContent.data
    if (data && typeof data === 'object' && !Array.isArray(data)) {
      const dataObject = data as Record<string, unknown>
      addValueSuggestion(suggestions, 'body.data.code', dataObject.code)
      addTypeSuggestion(suggestions, 'body.data.id', dataObject.id)
    }
  }

  return normalizeAssertionSuggestions(suggestions).slice(0, 4)
}

function maskSensitiveValue(value: unknown, keyPath: string): unknown {
  if (Array.isArray(value)) {
    return value.map(item => maskSensitiveValue(item, keyPath))
  }

  if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>

    if (
      typeof record.key === 'string' &&
      Object.prototype.hasOwnProperty.call(record, 'value') &&
      isSensitiveKey(record.key)
    ) {
      return { ...record, value: MASKED }
    }

    return Object.keys(record).reduce<Record<string, unknown>>((acc, key) => {
      const nextPath = keyPath ? `${keyPath}.${key}` : key
      acc[key] = isSensitiveKey(key)
        ? MASKED
        : maskSensitiveValue(record[key], nextPath)
      return acc
    }, {})
  }

  return isSensitiveKey(keyPath) ? MASKED : value
}

function isSensitiveKey(key: string): boolean {
  const normalized = key.toLowerCase().replace(/[^a-z0-9]/g, '')
  return (
    normalized === 'authorization' ||
    normalized === 'cookie' ||
    normalized === 'setcookie' ||
    normalized === 'password' ||
    normalized === 'passwd' ||
    normalized === 'secret' ||
    normalized === 'clientsecret' ||
    normalized === 'credential' ||
    normalized === 'apikey' ||
    normalized === 'xapikey' ||
    normalized.endsWith('token')
  )
}

function normalizeOperator(value: unknown): AssertionOperator | null {
  const raw = String(value ?? '').trim()
  const candidate = (OPERATOR_ALIASES[raw] ?? raw) as AssertionOperator
  return SUPPORTED_OPERATORS.has(candidate) ? candidate : null
}

function normalizeValueType(value: unknown, expectedValue: unknown): AssertionValueType | null {
  const raw = String(value ?? '').trim() as AssertionValueType
  if (SUPPORTED_VALUE_TYPES.has(raw)) {
    return raw
  }

  if (expectedValue === null) return 'null'
  if (typeof expectedValue === 'number') return 'number'
  if (typeof expectedValue === 'boolean') return 'boolean'
  if (typeof expectedValue === 'object') return 'json'
  if (typeof expectedValue === 'string') return 'string'
  return null
}

function coerceExpectedValue(value: unknown, valueType: AssertionValueType): unknown {
  if (valueType === 'null') {
    return null
  }
  if (valueType === 'number' && typeof value === 'string') {
    const numeric = Number(value)
    return Number.isNaN(numeric) ? value : numeric
  }
  if (valueType === 'boolean' && typeof value === 'string') {
    return value.toLowerCase() === 'true'
  }
  return value
}

function getJsonCandidates(text: string): string[] {
  const candidates: string[] = []
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i)
  if (fenced?.[1]) {
    candidates.push(fenced[1].trim())
  }

  candidates.push(text.trim())

  const objectStart = text.indexOf('{')
  const objectEnd = text.lastIndexOf('}')
  if (objectStart >= 0 && objectEnd > objectStart) {
    candidates.push(text.slice(objectStart, objectEnd + 1))
  }

  const arrayStart = text.indexOf('[')
  const arrayEnd = text.lastIndexOf(']')
  if (arrayStart >= 0 && arrayEnd > arrayStart) {
    candidates.push(text.slice(arrayStart, arrayEnd + 1))
  }

  return candidates.filter(Boolean)
}

function extractResponseLike(response: unknown): any {
  if (!response || typeof response !== 'object') {
    return null
  }

  const record = response as Record<string, unknown>
  return record.response && typeof record.response === 'object'
    ? record.response
    : record
}

function addValueSuggestion(
  suggestions: WorkbenchAssertionSuggestion[],
  fieldPath: string,
  value: unknown,
) {
  if (value === undefined) {
    return
  }

  const valueType = normalizeValueType(undefined, value)
  if (!valueType) {
    return
  }

  suggestions.push({
    field_path: fieldPath,
    operator: 'eq',
    expected_value: value,
    value_type: valueType,
    reason: 'Use a stable response field from the latest run.',
    source: 'fallback',
  })
}

function addTypeSuggestion(
  suggestions: WorkbenchAssertionSuggestion[],
  fieldPath: string,
  value: unknown,
) {
  const typeName = value === null
    ? 'None'
    : typeof value === 'number'
      ? Number.isInteger(value) ? 'int' : 'float'
      : typeof value === 'boolean'
        ? 'bool'
        : typeof value === 'string'
          ? 'str'
          : Array.isArray(value)
            ? 'list'
            : value && typeof value === 'object'
              ? 'dict'
              : null

  if (!typeName) {
    return
  }

  suggestions.push({
    field_path: fieldPath,
    operator: 'type_match',
    expected_value: typeName,
    value_type: 'string',
    reason: 'Assert the response field type without locking a volatile value.',
    source: 'fallback',
  })
}
