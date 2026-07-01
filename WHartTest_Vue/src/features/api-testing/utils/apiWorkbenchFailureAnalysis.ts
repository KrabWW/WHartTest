import { maskSensitiveWorkbenchContext } from './apiWorkbenchAssertions'

export type FailureReasonCategory =
  | 'assertion_mismatch'
  | 'environment_error'
  | 'network_error'
  | 'test_data_error'
  | 'service_error'
  | 'unknown'

export interface WorkbenchReportSummary {
  execution_id: number | null
  execution_status: string
  total_count: number
  success_count: number
  fail_count: number
  error_count: number
  duration: number | null
  start_time: string | null
  end_time: string | null
}

export interface WorkbenchFailureEvidence {
  case_result_id: number | null
  testcase_id: number | null
  testcase_name: string
  case_status: string
  report_id: number | null
  report_name: string
  step_id: number | null
  step_name: string
  elapsed: number | null
  request: unknown
  response: unknown
  assertion_result: unknown
  log_summary: string
  error_message: string
}

export interface WorkbenchFailureContext {
  report_summary: WorkbenchReportSummary
  failed_evidence: WorkbenchFailureEvidence | null
}

export interface WorkbenchFailureAnalysis {
  reason_category: FailureReasonCategory
  summary: string
  evidence: string[]
  suggested_next_steps: string[]
  confidence: number
}

const FAILURE_REASON_CATEGORIES = new Set<FailureReasonCategory>([
  'assertion_mismatch',
  'environment_error',
  'network_error',
  'test_data_error',
  'service_error',
  'unknown',
])

export function buildWorkbenchFailureContext(
  execution: Record<string, any> | null | undefined,
  caseResults: Array<Record<string, any>> | null | undefined,
): WorkbenchFailureContext {
  const results = Array.isArray(caseResults) ? caseResults : []

  return {
    report_summary: {
      execution_id: numberOrNull(execution?.id),
      execution_status: String(execution?.status ?? ''),
      total_count: numberOrDefault(execution?.total_count, results.length),
      success_count: numberOrDefault(
        execution?.success_count,
        results.filter(item => item.status === 'success').length,
      ),
      fail_count: numberOrDefault(
        execution?.fail_count,
        results.filter(item => item.status === 'failure' || item.status === 'fail').length,
      ),
      error_count: numberOrDefault(
        execution?.error_count,
        results.filter(item => item.status === 'error').length,
      ),
      duration: numberOrNull(execution?.duration),
      start_time: stringOrNull(execution?.start_time),
      end_time: stringOrNull(execution?.end_time),
    },
    failed_evidence: extractFirstFailureEvidence(results),
  }
}

export function normalizeFailureAnalysis(input: unknown): WorkbenchFailureAnalysis | null {
  const raw = (input as any)?.analysis && typeof (input as any).analysis === 'object'
    ? (input as any).analysis
    : input

  if (!raw || typeof raw !== 'object') {
    return null
  }

  const reasonCategory = String((raw as any).reason_category ?? '').trim() as FailureReasonCategory
  const summary = String((raw as any).summary ?? '').trim()
  const evidence = normalizeStringList((raw as any).evidence)
  const suggestedNextSteps = normalizeStringList(
    (raw as any).suggested_next_step ?? (raw as any).suggested_next_steps,
  )
  const confidence = Number((raw as any).confidence)

  if (!FAILURE_REASON_CATEGORIES.has(reasonCategory) || !summary || suggestedNextSteps.length === 0) {
    return null
  }

  return {
    reason_category: reasonCategory,
    summary: summary.slice(0, 400),
    evidence,
    suggested_next_steps: suggestedNextSteps,
    confidence: Number.isFinite(confidence) ? clamp(confidence, 0, 1) : 0.5,
  }
}

export function extractFailureAnalysisFromText(text: string): WorkbenchFailureAnalysis | null {
  for (const candidate of getJsonCandidates(text)) {
    try {
      const normalized = normalizeFailureAnalysis(JSON.parse(candidate))
      if (normalized) {
        return normalized
      }
    } catch {
      // Try the next candidate.
    }
  }

  return null
}

export function buildFailureAnalysisPrompt(context: WorkbenchFailureContext): string {
  return [
    'You are helping analyze a failed WHartTest API test report.',
    'Return JSON only. Do not include markdown, prose, or secrets.',
    'Do not change or invent execution facts. Treat request, response, assertion_result, and log_summary as immutable facts.',
    'The response must match this shape:',
    '{"reason_category":"assertion_mismatch","summary":"short diagnosis","evidence":["fact"],"suggested_next_step":"action","confidence":0.75}',
    `reason_category must be one of: ${Array.from(FAILURE_REASON_CATEGORIES).join(', ')}.`,
    'Use evidence only from the provided context. If facts are insufficient, choose unknown and say what to inspect next.',
    'Context JSON:',
    JSON.stringify(maskSensitiveWorkbenchContext(context), null, 2),
  ].join('\n')
}

export function generateFallbackFailureAnalysis(
  context: WorkbenchFailureContext,
): WorkbenchFailureAnalysis {
  const evidence = context.failed_evidence
  const category = inferFallbackCategory(evidence)
  const responseStatus = extractResponseStatus(evidence?.response)

  return {
    reason_category: category,
    summary: evidence
      ? `失败集中在步骤「${evidence.step_name || evidence.testcase_name || '未命名步骤'}」。`
      : '当前执行记录还没有可用于分析的失败步骤。',
    evidence: [
      evidence?.error_message,
      responseStatus !== null ? `HTTP 状态码 ${responseStatus}` : '',
      firstFailedAssertion(evidence?.assertion_result),
      evidence?.log_summary,
    ].filter(Boolean).slice(0, 3) as string[],
    suggested_next_steps: buildFallbackNextSteps(category),
    confidence: evidence ? 0.45 : 0.2,
  }
}

function extractFirstFailureEvidence(results: Array<Record<string, any>>): WorkbenchFailureEvidence | null {
  for (const result of results) {
    if (!isFailedCaseResult(result)) {
      continue
    }

    const report = result.report && typeof result.report === 'object'
      ? result.report as Record<string, any>
      : null
    const details = Array.isArray(report?.details) ? report.details : []
    const failedDetail = details.find((detail: any) => detail?.success === false) ?? details[0] ?? null

    return {
      case_result_id: numberOrNull(result.id),
      testcase_id: numberOrNull(result.testcase),
      testcase_name: String(result.testcase_name ?? report?.testcase_name ?? ''),
      case_status: String(result.status ?? report?.status ?? ''),
      report_id: numberOrNull(report?.id),
      report_name: String(report?.name ?? ''),
      step_id: numberOrNull(failedDetail?.id),
      step_name: String(failedDetail?.step_name ?? ''),
      elapsed: numberOrNull(failedDetail?.elapsed),
      request: failedDetail?.request ?? null,
      response: failedDetail?.response ?? null,
      assertion_result: failedDetail?.validators ?? null,
      log_summary: summarizeLog(report?.summary?.log ?? report?.summary ?? result.error_message ?? ''),
      error_message: String(result.error_message ?? ''),
    }
  }

  return null
}

function isFailedCaseResult(result: Record<string, any>): boolean {
  const status = String(result.status ?? '').toLowerCase()
  if (status === 'failure' || status === 'fail' || status === 'error') {
    return true
  }

  const report = result.report && typeof result.report === 'object'
    ? result.report as Record<string, any>
    : null

  return Boolean(
    Number(report?.fail_count ?? 0) > 0 ||
      Number(report?.error_count ?? 0) > 0 ||
      (Array.isArray(report?.details) && report.details.some((detail: any) => detail?.success === false)),
  )
}

function inferFallbackCategory(evidence: WorkbenchFailureEvidence | null | undefined): FailureReasonCategory {
  if (!evidence) {
    return 'unknown'
  }

  const haystack = `${evidence.error_message} ${evidence.log_summary}`.toLowerCase()
  const responseStatus = extractResponseStatus(evidence.response)

  if (haystack.includes('timeout') || haystack.includes('network') || haystack.includes('connection')) {
    return 'network_error'
  }
  if (haystack.includes('environment') || haystack.includes('base_url') || haystack.includes('variable')) {
    return 'environment_error'
  }
  if (firstFailedAssertion(evidence.assertion_result)) {
    return 'assertion_mismatch'
  }
  if (responseStatus !== null && responseStatus >= 500) {
    return 'service_error'
  }
  if (responseStatus !== null && responseStatus >= 400) {
    return 'test_data_error'
  }

  return 'unknown'
}

function buildFallbackNextSteps(category: FailureReasonCategory): string[] {
  const common = '对照工作台展示的请求、响应和断言结果复核事实。'

  if (category === 'assertion_mismatch') {
    return [common, '确认接口返回契约是否变化；如果契约正常，再调整断言期望值。']
  }
  if (category === 'environment_error') {
    return [common, '检查当前环境、base_url、变量和密钥配置是否与执行计划一致。']
  }
  if (category === 'test_data_error') {
    return [common, '检查 URL、方法、参数、请求体和认证头是否符合接口要求。']
  }
  if (category === 'service_error') {
    return [common, '携带请求 ID、响应体和后端日志时间点排查服务端异常。']
  }
  if (category === 'network_error') {
    return [common, '检查网络连通性、超时配置、目标服务状态和依赖服务可用性。']
  }

  return [common, '补充后端日志、请求链路 ID 或更完整的失败步骤后再判断原因。']
}

function firstFailedAssertion(value: unknown): string {
  const extractor = (value as any)?.validate_extractor
  if (!Array.isArray(extractor)) {
    return ''
  }

  const failed = extractor.find(item => String(item?.check_result ?? '').toLowerCase() === 'fail')
  if (!failed) {
    return ''
  }

  const check = String(failed.check ?? '')
  const comparator = String(failed.comparator ?? '')
  const expect = String(failed.expect_value ?? failed.expect ?? '')
  const actual = String(failed.check_value ?? '')
  return `断言失败 ${check} ${comparator}: 期望 ${expect}，实际 ${actual}`
}

function extractResponseStatus(response: unknown): number | null {
  const value = (response as any)?.status_code ?? (response as any)?.status
  const numberValue = Number(value)
  return Number.isFinite(numberValue) ? numberValue : null
}

function normalizeStringList(value: unknown): string[] {
  if (typeof value === 'string') {
    const trimmed = value.trim()
    return trimmed ? [trimmed] : []
  }

  if (!Array.isArray(value)) {
    return []
  }

  return value
    .map(item => String(item ?? '').trim())
    .filter(Boolean)
    .slice(0, 6)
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

  return candidates.filter(Boolean)
}

function summarizeLog(value: unknown): string {
  const text = typeof value === 'string' ? value : JSON.stringify(value ?? '')
  return text.slice(0, 1200)
}

function numberOrNull(value: unknown): number | null {
  const numberValue = Number(value)
  return Number.isFinite(numberValue) ? numberValue : null
}

function numberOrDefault(value: unknown, fallback: number): number {
  return numberOrNull(value) ?? fallback
}

function stringOrNull(value: unknown): string | null {
  return value === null || value === undefined ? null : String(value)
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}
