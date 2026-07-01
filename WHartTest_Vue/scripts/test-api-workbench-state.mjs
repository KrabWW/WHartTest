import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { build } from 'esbuild'

const root = resolve(import.meta.dirname, '..')
const outdir = resolve(root, 'node_modules/.tmp/api-workbench-tests')

await mkdir(outdir, { recursive: true })

await build({
  entryPoints: [
    resolve(root, 'src/features/api-testing/utils/apiWorkbenchState.ts'),
    resolve(root, 'src/features/api-testing/utils/apiWorkbenchAssertions.ts'),
    resolve(root, 'src/features/api-testing/utils/apiWorkbenchFailureAnalysis.ts'),
  ],
  outdir,
  entryNames: '[name]-test',
  bundle: true,
  format: 'esm',
  platform: 'node',
  sourcemap: false,
})

const {
  hasWorkbenchRequestChanges,
  normalizeWorkbenchDebugError,
  normalizeWorkbenchDebugResult,
} = await import(pathToFileURL(resolve(outdir, 'apiWorkbenchState-test.js')))

const {
  assertionSuggestionsToValidators,
  extractAssertionSuggestionsFromText,
  generateFallbackAssertionSuggestions,
  maskSensitiveWorkbenchContext,
  normalizeAssertionSuggestions,
} = await import(pathToFileURL(resolve(outdir, 'apiWorkbenchAssertions-test.js')))

const {
  buildFailureAnalysisPrompt,
  buildWorkbenchFailureContext,
  extractFailureAnalysisFromText,
  generateFallbackFailureAnalysis,
  normalizeFailureAnalysis,
} = await import(pathToFileURL(resolve(outdir, 'apiWorkbenchFailureAnalysis-test.js')))

const interfaceDefinition = {
  id: 7,
  method: 'GET',
  url: '/api/users',
  name: 'List users',
  module: 3,
  headers: [{ enabled: true, key: 'Accept', value: 'application/json' }],
  params: [],
  body: { type: 'none', content: null },
  setup_hooks: [],
  teardown_hooks: [],
  extract: {},
  validators: [],
}

assert.equal(
  hasWorkbenchRequestChanges({
    interfaceId: 7,
    method: 'GET',
    url: '/api/users',
    name: 'List users',
    module: 3,
    headers: [{ enabled: true, key: 'Accept', value: 'application/json' }],
    params: [],
    body: { type: 'none', content: null },
    setupHooks: [],
    teardownHooks: [],
    extractRules: {},
    assertRules: [],
  }, interfaceDefinition),
  false,
  'unchanged opened interface should not be dirty',
)

assert.equal(
  hasWorkbenchRequestChanges({
    interfaceId: 7,
    method: 'POST',
    url: '/api/users',
    name: 'List users',
    module: 3,
  }, interfaceDefinition),
  true,
  'method edits should be dirty',
)

assert.equal(
  hasWorkbenchRequestChanges({
    method: 'GET',
    url: '',
    name: 'New request',
  }, undefined),
  false,
  'blank new request should not block switching',
)

assert.equal(
  hasWorkbenchRequestChanges({
    method: 'GET',
    url: '/health',
    name: 'New request',
  }, undefined),
  true,
  'edited new request should be dirty',
)

const success = normalizeWorkbenchDebugResult({
  status_code: 201,
  elapsed: 34.125,
  request: { method: 'POST', url: '/api/users' },
  response: {
    status_code: 201,
    headers: { 'Content-Type': 'application/json' },
    content: { id: 1 },
    content_size: 8,
  },
  validation_results: [{ check_result: 'pass' }],
  extracted_variables: { user_id: 1 },
})

assert.equal(success.status, 201)
assert.equal(success.time, 34.125)
assert.equal(success.size, 8)
assert.deepEqual(success.response.content, { id: 1 })

const error = normalizeWorkbenchDebugError({
  response: {
    data: {
      error: 'Missing environment variable: token',
    },
  },
})

assert.equal(error.status, null)
assert.match(error.data.message, /Missing environment variable/)
assert.equal(error.response.content.detail, 'Missing environment variable: token')

const maskedContext = maskSensitiveWorkbenchContext({
  headers: [
    { key: 'Authorization', value: 'Bearer live-token', enabled: true },
    { key: 'Accept', value: 'application/json', enabled: true },
  ],
  body: {
    type: 'raw',
    content: {
      username: 'demo',
      password: 'secret-value',
    },
  },
})

assert.equal(maskedContext.headers[0].value, '***MASKED***')
assert.equal(maskedContext.headers[1].value, 'application/json')
assert.equal(maskedContext.body.content.password, '***MASKED***')

const normalizedSuggestions = normalizeAssertionSuggestions({
  suggestions: [
    {
      field_path: 'status_code',
      operator: 'equals',
      expected_value: '200',
      value_type: 'number',
      reason: 'status should stay OK',
    },
    {
      field_path: 'body.data.id',
      operator: 'type_match',
      expected_value: 'int',
      value_type: 'string',
      reason: 'id value is volatile',
    },
    {
      field_path: '',
      operator: 'bad',
      expected_value: 1,
      value_type: 'number',
      reason: 'invalid',
    },
  ],
})

assert.equal(normalizedSuggestions.length, 2)
assert.equal(normalizedSuggestions[0].operator, 'eq')
assert.equal(normalizedSuggestions[0].expected_value, 200)
assert.deepEqual(assertionSuggestionsToValidators(normalizedSuggestions), [
  { eq: ['status_code', 200] },
  { type_match: ['body.data.id', 'int'] },
])

const parsedSuggestions = extractAssertionSuggestionsFromText(`
\`\`\`json
{"suggestions":[{"field_path":"body.success","operator":"eq","expected_value":true,"value_type":"boolean","reason":"latest response is successful"}]}
\`\`\`
`)

assert.equal(parsedSuggestions.length, 1)
assert.equal(parsedSuggestions[0].field_path, 'body.success')
assert.equal(parsedSuggestions[0].expected_value, true)

const fallbackSuggestions = generateFallbackAssertionSuggestions({
  request: { method: 'GET', url: '/api/users' },
  response: {
    status: 200,
    response: {
      status_code: 200,
      content: {
        success: true,
        data: { id: 123 },
      },
    },
  },
})

assert.ok(fallbackSuggestions.some(item => item.field_path === 'status_code'))
assert.ok(fallbackSuggestions.some(item => item.field_path === 'body.success'))

const failureContext = buildWorkbenchFailureContext({
  id: 501,
  status: 'completed',
  total_count: 1,
  success_count: 0,
  fail_count: 1,
  error_count: 0,
  duration: 1.42,
}, [
  {
    id: 91,
    testcase: 41,
    testcase_name: 'List users case',
    status: 'failure',
    error_message: '',
    report: {
      id: 61,
      name: 'List users report',
      status: 'failure',
      fail_count: 1,
      error_count: 0,
      summary: { log: 'assertion failed' },
      details: [
        {
          id: 71,
          step_name: 'List users',
          success: false,
          elapsed: 0.23,
          request: {
            method: 'GET',
            url: '/api/users',
            headers: { Authorization: 'Bearer secret-token' },
          },
          response: {
            status_code: 200,
            body: { success: false },
          },
          validators: {
            validate_extractor: [
              {
                check: 'body.success',
                comparator: 'eq',
                expect_value: true,
                check_value: false,
                check_result: 'fail',
              },
            ],
          },
        },
      ],
    },
  },
])

assert.equal(failureContext.report_summary.fail_count, 1)
assert.equal(failureContext.failed_evidence.step_name, 'List users')
assert.equal(failureContext.failed_evidence.report_id, 61)
const failureAnalysisPrompt = buildFailureAnalysisPrompt(failureContext)
assert.match(
  failureAnalysisPrompt,
  /\*\*\*MASKED\*\*\*/,
  'failure analysis prompt should mask sensitive headers',
)
assert.match(
  failureAnalysisPrompt,
  /suggested_next_step/,
  'failure analysis prompt should request the spec singular suggested_next_step field',
)
assert.doesNotMatch(
  failureAnalysisPrompt,
  /suggested_next_steps/,
  'failure analysis prompt should not request the internal plural UI field',
)

const parsedFailureAnalysis = extractFailureAnalysisFromText(`
\`\`\`json
{"reason_category":"assertion_mismatch","summary":"response contract changed","evidence":["body.success was false"],"suggested_next_steps":["check contract"],"confidence":0.82}
\`\`\`
`)

assert.equal(parsedFailureAnalysis.reason_category, 'assertion_mismatch')
assert.equal(parsedFailureAnalysis.confidence, 0.82)

const singularFailureAnalysis = normalizeFailureAnalysis({
  reason_category: 'environment_error',
  summary: 'environment variable is missing',
  evidence: ['base_url is empty'],
  suggested_next_step: 'select a complete environment before running the plan',
  confidence: 0.66,
})

assert.deepEqual(
  singularFailureAnalysis.suggested_next_steps,
  ['select a complete environment before running the plan'],
  'failure analysis should accept the spec singular suggested_next_step field',
)

assert.equal(
  normalizeFailureAnalysis({
    reason_category: 'not_allowed',
    summary: 'bad category',
    evidence: [],
    suggested_next_steps: ['x'],
    confidence: 1,
  }),
  null,
  'failure reason category must be a fixed enum value',
)

const fallbackFailureAnalysis = generateFallbackFailureAnalysis(failureContext)
assert.equal(fallbackFailureAnalysis.reason_category, 'assertion_mismatch')
assert.ok(fallbackFailureAnalysis.suggested_next_steps.length > 0)

console.log('api-workbench-state tests passed')
