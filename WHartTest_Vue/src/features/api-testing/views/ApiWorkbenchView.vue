<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { Message, Modal } from '@arco-design/web-vue'
import {
  IconCheck,
  IconPlus,
  IconRefresh,
  IconRobot,
  IconSave,
  IconSend,
  IconThunderbolt,
} from '@arco-design/web-vue/es/icon'
import { useProjectStore } from '@/store/projectStore'
import { useEnvironmentStore } from '../stores/environmentStore'
import { useApiTabsStore } from '../stores/apiTabsStore'
import ApiDetail from '../components/interfaces/ApiDetail.vue'
import { getInterfaces, type ApiInterface } from '../services/interfaceService'
import { getModules, type ApiModule } from '../services/moduleService'
import { testcaseService } from '../services/testcaseService'
import { testTaskService } from '../services/testTaskService'
import { testReportService } from '../services/testReportService'
import { toArray } from '../services/responseHelpers'
import { analyzeFailureForWorkbench, suggestAssertionsForWorkbench } from '../services/apiWorkbenchAiService'
import { recordWorkbenchAudit, type WorkbenchAuditPayload } from '../services/apiWorkbenchAuditService'
import type { ApiTestTaskCaseResult, ApiTestTaskExecution, ApiTestTaskSuite } from '../types/testtask'
import type { ApiTestReport } from '../types/testcase'
import {
  assertionSuggestionsToValidators,
  type WorkbenchAssertionContext,
  type WorkbenchAssertionSuggestion,
} from '../utils/apiWorkbenchAssertions'
import {
  buildWorkbenchFailureContext,
  type FailureReasonCategory,
  type WorkbenchFailureAnalysis,
  type WorkbenchFailureContext,
} from '../utils/apiWorkbenchFailureAnalysis'
import { hasWorkbenchRequestChanges } from '../utils/apiWorkbenchState'
import '../styles/arco-overrides.css'

type FlatModule = ApiModule & { level: number }
type PendingWorkbenchAction = () => void | Promise<void>
type SuggestedAssertionItem = WorkbenchAssertionSuggestion & { id: string }
type WorkbenchCaseResult = Omit<ApiTestTaskCaseResult, 'report'> & {
  testcase_name?: string
  report?: (ApiTestReport & { details?: any[] }) | number | null
}

const router = useRouter()
const projectStore = useProjectStore()
const environmentStore = useEnvironmentStore()
const tabsStore = useApiTabsStore()

const selectedProjectId = ref<number | null>(null)
const modules = ref<ApiModule[]>([])
const interfaces = ref<ApiInterface[]>([])
const selectedInterface = ref<ApiInterface | undefined>()
const selectedModuleId = ref<number | undefined>()
const loading = ref(false)
const errorMessage = ref('')
const detailKey = ref(0)
const apiDetailRef = ref<{
  saveCurrentRequest?: () => Promise<ApiInterface | null>
  getCurrentWorkbenchContext?: () => WorkbenchAssertionContext
  applyWorkbenchAssertions?: (validators: Array<Record<string, [string, any]>>) => unknown[]
}>()
const unsavedDialogVisible = ref(false)
const savingBeforeNavigate = ref(false)
const pendingWorkbenchAction = ref<PendingWorkbenchAction | null>(null)
const assertionLoading = ref(false)
const assertionError = ref('')
const assertionSource = ref<'ai' | 'fallback' | null>(null)
const assertionSuggestions = ref<SuggestedAssertionItem[]>([])
const selectedAssertionIds = ref<string[]>([])
const saveCaseLoading = ref(false)
const lastSavedTestCase = ref<{ id: number; name: string } | null>(null)
const testPlans = ref<ApiTestTaskSuite[]>([])
const selectedTestPlanId = ref<number | null>(null)
const testPlanLoading = ref(false)
const testPlanActionLoading = ref(false)
const lastTaskExecution = ref<ApiTestTaskExecution | null>(null)
const reportLoading = ref(false)
const reportCaseResults = ref<WorkbenchCaseResult[]>([])
const failureContext = ref<WorkbenchFailureContext | null>(null)
const failureAnalysisLoading = ref(false)
const failureAnalysisError = ref('')
const failureAnalysisSource = ref<'ai' | 'fallback' | null>(null)
const failureAnalysis = ref<WorkbenchFailureAnalysis | null>(null)

const currentProject = computed(() => projectStore.currentProject)
const currentEnvironment = computed(() => environmentStore.currentEnvironment)
const activeEditorTab = computed(() => tabsStore.tabs.find(tab => tab.id === tabsStore.activeTabId))
const hasUnsavedChanges = computed(() =>
  hasWorkbenchRequestChanges(activeEditorTab.value, selectedInterface.value),
)
const selectedAssertions = computed(() =>
  assertionSuggestions.value.filter(item => selectedAssertionIds.value.includes(item.id)),
)
const testPlanOptions = computed(() =>
  testPlans.value.map(plan => ({
    label: `${plan.name} (${getTestPlanCaseCount(plan)})`,
    value: plan.id,
  })),
)
const selectedTestPlan = computed(() =>
  testPlans.value.find(plan => plan.id === selectedTestPlanId.value) ?? null,
)
const reportSummary = computed(() => failureContext.value?.report_summary ?? null)
const failedEvidence = computed(() => failureContext.value?.failed_evidence ?? null)

const projectOptions = computed(() => projectStore.projectOptions)
const environmentOptions = computed(() => environmentStore.environmentOptions)

const flattenedModules = computed(() => flattenModules(modules.value))

const selectedModule = computed(() => {
  const moduleId = normalizeModuleId(selectedInterface.value?.module) ?? selectedModuleId.value
  return moduleId ? findModuleById(modules.value, moduleId) : undefined
})

const ungroupedInterfaces = computed(() =>
  interfaces.value.filter(item => normalizeModuleId(item.module) === undefined),
)

const moduleSections = computed(() =>
  flattenedModules.value.map(module => ({
    module,
    interfaces: interfaces.value.filter(item => normalizeModuleId(item.module) === module.id),
  })),
)

onMounted(async () => {
  if (projectStore.projectList.length === 0) {
    await projectStore.fetchProjects()
  }
  selectedProjectId.value = projectStore.currentProjectId
  if (projectStore.currentProjectId) {
    await loadWorkbenchData(projectStore.currentProjectId)
  }
})

watch(
  () => projectStore.currentProjectId,
  async projectId => {
    selectedProjectId.value = projectId
    selectedInterface.value = undefined
    selectedModuleId.value = undefined
    detailKey.value += 1
    if (projectId) {
      await loadWorkbenchData(projectId)
    } else {
      modules.value = []
      interfaces.value = []
      testPlans.value = []
      selectedTestPlanId.value = null
    }
  },
)

async function loadWorkbenchData(projectId: number) {
  loading.value = true
  errorMessage.value = ''

  try {
    const [moduleResponse, interfaceResponse] = await Promise.all([
      getModules({ project_id: projectId, page: 1, page_size: 1000 }),
      getInterfaces({ project_id: projectId, page: 1, page_size: 1000 }),
      environmentStore.fetchEnvironments(projectId),
    ])

    modules.value = toArray<ApiModule>(moduleResponse.data?.results ?? moduleResponse.data)
    interfaces.value = toArray<ApiInterface>(interfaceResponse.data?.results ?? interfaceResponse.data)

    if (selectedInterface.value?.id) {
      selectedInterface.value = interfaces.value.find(item => item.id === selectedInterface.value?.id)
    }

    await loadTestPlans(projectId)
  } catch (error: any) {
    errorMessage.value = error.message || '加载工作台数据失败'
    modules.value = []
    interfaces.value = []
  } finally {
    loading.value = false
  }
}

async function loadTestPlans(projectId: number) {
  testPlanLoading.value = true
  try {
    const response = await testTaskService.listSuites(projectId, { page: 1, page_size: 1000 })
    testPlans.value = toArray<ApiTestTaskSuite>((response.data as any)?.results ?? response.data)

    if (selectedTestPlanId.value && !testPlans.value.some(plan => plan.id === selectedTestPlanId.value)) {
      selectedTestPlanId.value = testPlans.value[0]?.id ?? null
    } else if (!selectedTestPlanId.value) {
      selectedTestPlanId.value = testPlans.value[0]?.id ?? null
    }
  } catch {
    testPlans.value = []
    selectedTestPlanId.value = null
  } finally {
    testPlanLoading.value = false
  }
}

function handleProjectChange(projectId: number | string | Record<string, unknown> | undefined) {
  const normalizedProjectId = Number(projectId)
  if (!Number.isFinite(normalizedProjectId)) {
    return
  }
  runWithUnsavedGuard(() => {
    projectStore.setCurrentProjectById(normalizedProjectId)
  })
}

function handleEnvironmentChange(environmentId: number | string | Record<string, unknown> | undefined) {
  const normalizedEnvironmentId = Number(environmentId)
  environmentStore.setCurrentEnvironment(
    Number.isFinite(normalizedEnvironmentId) && normalizedEnvironmentId > 0
      ? normalizedEnvironmentId
      : null,
  )
}

function handleModuleSelect(module: ApiModule) {
  runWithUnsavedGuard(() => {
    selectModule(module)
  })
}

function selectModule(module: ApiModule) {
  selectedModuleId.value = module.id
  selectedInterface.value = undefined
  detailKey.value += 1
}

function handleInterfaceSelect(api: ApiInterface) {
  runWithUnsavedGuard(() => {
    openInterface(api)
  })
}

function openInterface(api: ApiInterface) {
  selectedInterface.value = api
  selectedModuleId.value = normalizeModuleId(api.module)
  tabsStore.openOrActivateInterface(api)
}

function handleCreateRequest() {
  runWithUnsavedGuard(() => {
    createRequest()
  })
}

function createRequest() {
  selectedInterface.value = undefined
  selectedModuleId.value = selectedModuleId.value ?? flattenedModules.value[0]?.id
  tabsStore.createTab()
  detailKey.value += 1
}

async function handleRefresh(moduleId?: number) {
  if (!projectStore.currentProjectId) {
    return
  }
  if (moduleId) {
    selectedModuleId.value = moduleId
  }
  await loadWorkbenchData(projectStore.currentProjectId)
  Message.success('工作台数据已刷新')
}

function handleInterfaceUpdated(api?: ApiInterface) {
  selectedInterface.value = api
  if (api?.module) {
    selectedModuleId.value = normalizeModuleId(api.module)
  }
}

function runWithUnsavedGuard(action: PendingWorkbenchAction) {
  if (hasUnsavedChanges.value) {
    pendingWorkbenchAction.value = action
    unsavedDialogVisible.value = true
    return
  }

  void action()
}

function closeUnsavedDialog() {
  unsavedDialogVisible.value = false
  pendingWorkbenchAction.value = null
}

async function runPendingWorkbenchAction() {
  const action = pendingWorkbenchAction.value
  unsavedDialogVisible.value = false
  pendingWorkbenchAction.value = null
  await action?.()
}

async function handleDiscardUnsavedAndContinue() {
  await runPendingWorkbenchAction()
}

async function handleSaveUnsavedAndContinue() {
  if (!apiDetailRef.value?.saveCurrentRequest) {
    Message.warning('当前请求编辑器未就绪')
    return
  }

  savingBeforeNavigate.value = true
  try {
    const saved = await apiDetailRef.value.saveCurrentRequest()
    if (saved) {
      await runPendingWorkbenchAction()
    }
  } finally {
    savingBeforeNavigate.value = false
  }
}

async function handleGenerateAssertions() {
  if (!projectStore.currentProjectId) {
    Message.warning('请先选择项目')
    return
  }

  const context = getActiveWorkbenchContext()
  if (!context) {
    return
  }

  if (!hasResponseForAssertions(context)) {
    Message.warning('请先执行一次请求，再生成断言建议')
    return
  }

  assertionLoading.value = true
  assertionError.value = ''
  lastSavedTestCase.value = null

  try {
    const result = await suggestAssertionsForWorkbench(Number(projectStore.currentProjectId), context)
    assertionSource.value = result.source
    assertionError.value = result.error || ''
    assertionSuggestions.value = result.suggestions.map((suggestion, index) => ({
      ...suggestion,
      id: `${suggestion.field_path}:${suggestion.operator}:${index}`,
    }))
    selectedAssertionIds.value = assertionSuggestions.value.map(item => item.id)
    auditWorkbenchAction({
      source: 'ai',
      tool_name: 'suggest_assertions',
      tool_level: 'ai_suggestion',
      input_summary: `${context.request.method || 'GET'} ${context.request.url || ''}; response available=${hasResponseForAssertions(context)}`,
      output_summary: `${assertionSuggestions.value.length} suggestions; source=${result.source}`,
      wrote_data: false,
      target_object: getActiveRequestAuditTarget(),
      confirmed_by_user: false,
      status: result.error ? 'failed' : 'success',
      error_message: result.error || '',
    })

    if (assertionSuggestions.value.length === 0) {
      Message.warning('暂未生成可用断言建议')
      return
    }

    if (result.source === 'fallback') {
      Message.warning('AI 暂不可用，已生成基础断言建议')
    } else {
      Message.success('已生成 AI 断言建议')
    }
  } finally {
    assertionLoading.value = false
  }
}

function handleApplySelectedAssertions() {
  if (selectedAssertions.value.length === 0) {
    Message.warning('请先选择要应用的断言')
    return
  }

  const validators = assertionSuggestionsToValidators(selectedAssertions.value)
  apiDetailRef.value?.applyWorkbenchAssertions?.(validators)
  auditWorkbenchAction({
    source: 'workbench',
    tool_name: 'apply_assertions',
    tool_level: 'write',
    input_summary: `${selectedAssertions.value.length} selected AI assertion suggestions`,
    output_summary: `${validators.length} validators applied to draft`,
    wrote_data: true,
    target_object: getActiveRequestAuditTarget(),
    confirmed_by_user: true,
    status: 'success',
  })
  Message.success(`已应用 ${validators.length} 条断言`)
}

function handleSaveAsTestCase() {
  Modal.confirm({
    title: '保存为 API 用例',
    content: '将先保存当前请求，再把当前 extract 和已确认断言写入一个单步骤 ApiTestCase。',
    okText: '保存',
    cancelText: '取消',
    onOk: () => saveCurrentRequestAsTestCase(),
  })
}

async function saveCurrentRequestAsTestCase() {
  if (!projectStore.currentProjectId) {
    Message.warning('请先选择项目')
    return
  }

  if (selectedAssertions.value.length > 0) {
    apiDetailRef.value?.applyWorkbenchAssertions?.(assertionSuggestionsToValidators(selectedAssertions.value))
  }

  saveCaseLoading.value = true

  try {
    const savedInterface = await apiDetailRef.value?.saveCurrentRequest?.()
    if (!savedInterface?.id) {
      Message.warning('当前请求未能保存为接口')
      return
    }

    const context = getActiveWorkbenchContext()
    if (!context) {
      return
    }

    const interfaceData = buildTestCaseInterfaceData(savedInterface, context)
    const testCaseName = buildWorkbenchTestCaseName(savedInterface.name || context.request.name || 'API request')
    const response = await testcaseService.create(Number(projectStore.currentProjectId), {
      name: testCaseName,
      description: 'Created from API workbench.',
      priority: 'P2',
      config: {
        source: 'api-workbench-v1',
      },
      steps_info: [
        {
          name: savedInterface.name || context.request.name || 'API request',
          order: 1,
          interface_id: savedInterface.id,
          interface_data: interfaceData,
          config: {
            source: 'api-workbench-v1',
            validators: interfaceData.validators,
            extract: interfaceData.extract,
          },
          sync_fields: [
            'method',
            'url',
            'headers',
            'params',
            'body',
            'extract',
            'validators',
            'setup_hooks',
            'teardown_hooks',
          ],
        },
      ],
    } as any)

    const savedCase = response.data
    if (savedCase?.id) {
      lastSavedTestCase.value = { id: savedCase.id, name: savedCase.name || testCaseName }
    }
    const validatorCount = Array.isArray(interfaceData.validators) ? interfaceData.validators.length : 0
    auditWorkbenchAction({
      source: 'workbench',
      tool_name: 'save_api_test_case',
      tool_level: 'write',
      input_summary: `interface:${savedInterface.id}; validators:${validatorCount}`,
      output_summary: `api_testcase:${savedCase?.id || 'unknown'}`,
      wrote_data: true,
      target_object: savedCase?.id ? `api_testcase:${savedCase.id}` : `api_interface:${savedInterface.id}`,
      confirmed_by_user: true,
      status: 'success',
    })

    await handleRefresh(normalizeModuleId(savedInterface.module) ?? selectedModuleId.value)
    Message.success(`已保存为用例：${savedCase?.name || testCaseName}`)
  } finally {
    saveCaseLoading.value = false
  }
}

function openLastSavedTestCase() {
  if (!lastSavedTestCase.value?.id) {
    return
  }

  router.push({
    name: 'ApiTestCaseEdit',
    params: { id: lastSavedTestCase.value.id },
  })
}

function handleAddSavedCaseToPlan() {
  if (!lastSavedTestCase.value || !selectedTestPlan.value) {
    Message.warning('请先保存用例并选择测试计划')
    return
  }

  Modal.confirm({
    title: '加入测试计划',
    content: `将用例「${lastSavedTestCase.value.name}」加入计划「${selectedTestPlan.value.name}」。`,
    okText: '加入',
    cancelText: '取消',
    onOk: () => addSavedCaseToPlan(selectedTestPlan.value!.id),
  })
}

async function addSavedCaseToPlan(planId: number) {
  if (!projectStore.currentProjectId || !lastSavedTestCase.value) {
    return
  }

  testPlanActionLoading.value = true
  try {
    await testTaskService.addTestcases(Number(projectStore.currentProjectId), planId, {
      testcase_ids: [lastSavedTestCase.value.id],
    })
    await loadTestPlans(Number(projectStore.currentProjectId))
    selectedTestPlanId.value = planId
    auditWorkbenchAction({
      source: 'workbench',
      tool_name: 'add_case_to_plan',
      tool_level: 'write',
      input_summary: `api_testcase:${lastSavedTestCase.value.id}`,
      output_summary: `added to api_task_suite:${planId}`,
      wrote_data: true,
      target_object: `api_task_suite:${planId}`,
      confirmed_by_user: true,
      status: 'success',
    })
    Message.success('已加入测试计划')
  } finally {
    testPlanActionLoading.value = false
  }
}

function handleCreateMinimalPlanAndAddCase() {
  if (!lastSavedTestCase.value) {
    Message.warning('请先保存一个 API 用例')
    return
  }

  Modal.confirm({
    title: '新建测试计划',
    content: '将创建一个最小 ApiTestTaskSuite，fail_fast=false，并把当前用例加入计划。',
    okText: '创建',
    cancelText: '取消',
    onOk: () => createMinimalPlanAndAddCase(),
  })
}

async function createMinimalPlanAndAddCase() {
  if (!projectStore.currentProjectId || !lastSavedTestCase.value) {
    return
  }

  testPlanActionLoading.value = true
  try {
    const response = await testTaskService.createSuite(Number(projectStore.currentProjectId), {
      name: buildWorkbenchPlanName(lastSavedTestCase.value.name),
      description: 'Created from API workbench.',
      priority: 'P2',
      fail_fast: false,
    } as any)
    const plan = response.data
    if (plan?.id) {
      await testTaskService.addTestcases(Number(projectStore.currentProjectId), plan.id, {
        testcase_ids: [lastSavedTestCase.value.id],
      })
      selectedTestPlanId.value = plan.id
      auditWorkbenchAction({
        source: 'workbench',
        tool_name: 'create_minimal_plan_and_add_case',
        tool_level: 'write',
        input_summary: `api_testcase:${lastSavedTestCase.value.id}; fail_fast=false`,
        output_summary: `created api_task_suite:${plan.id}`,
        wrote_data: true,
        target_object: `api_task_suite:${plan.id}`,
        confirmed_by_user: true,
        status: 'success',
      })
    }
    await loadTestPlans(Number(projectStore.currentProjectId))
    Message.success('已新建测试计划并加入用例')
  } finally {
    testPlanActionLoading.value = false
  }
}

function handleRunSelectedPlan() {
  if (!selectedTestPlan.value || !projectStore.currentProjectId) {
    Message.warning('请先选择测试计划')
    return
  }

  const caseCount = getTestPlanCaseCount(selectedTestPlan.value)
  if (caseCount === 0) {
    Message.warning('测试计划中还没有用例')
    return
  }

  Modal.confirm({
    title: '执行测试计划',
    content: `项目：${currentProject.value?.name || '-'}；环境：${currentEnvironment.value?.name || '未选择'}；用例数：${caseCount}；影响范围：只执行该 API 测试计划。`,
    okText: '执行',
    cancelText: '取消',
    onOk: () => runSelectedPlan(),
  })
}

async function runSelectedPlan() {
  if (!projectStore.currentProjectId || !selectedTestPlan.value) {
    return
  }

  testPlanActionLoading.value = true
  try {
    const response = await testTaskService.createExecution(Number(projectStore.currentProjectId), {
      task_suite_id: selectedTestPlan.value.id,
      environment_id: environmentStore.currentEnvironmentId ?? undefined,
    })
    lastTaskExecution.value = response.data ?? null
    resetReportState()
    auditWorkbenchAction({
      source: 'workbench',
      tool_name: 'run_test_plan',
      tool_level: 'execute',
      input_summary: `api_task_suite:${selectedTestPlan.value.id}; environment:${environmentStore.currentEnvironmentId ?? 'none'}`,
      output_summary: `api_task_execution:${lastTaskExecution.value?.id || 'unknown'}; status:${lastTaskExecution.value?.status || 'unknown'}`,
      wrote_data: true,
      target_object: lastTaskExecution.value?.id
        ? `api_task_execution:${lastTaskExecution.value.id}`
        : `api_task_suite:${selectedTestPlan.value.id}`,
      confirmed_by_user: true,
      status: 'success',
    })
    Message.success('已提交测试计划执行')
  } finally {
    testPlanActionLoading.value = false
  }
}

function openLastTaskExecution() {
  if (!lastTaskExecution.value?.id) {
    return
  }

  router.push({
    name: 'ApiTestTaskExecutionDetail',
    params: { id: lastTaskExecution.value.id },
  })
}

function openLastTaskExecutionResults() {
  if (!lastTaskExecution.value?.id) {
    return
  }

  router.push({
    name: 'ApiTestTaskExecutionCaseResults',
    params: { id: lastTaskExecution.value.id },
  })
}

function openFailedReport() {
  if (!failedEvidence.value?.report_id) {
    return
  }

  router.push({
    name: 'ApiTestReportDetail',
    params: { id: failedEvidence.value.report_id },
  })
}

async function handleRefreshLastExecutionReport() {
  if (!projectStore.currentProjectId || !lastTaskExecution.value?.id) {
    Message.warning('请先执行一次测试计划')
    return
  }

  reportLoading.value = true
  failureAnalysis.value = null
  failureAnalysisSource.value = null
  failureAnalysisError.value = ''

  try {
    const projectId = Number(projectStore.currentProjectId)
    const executionId = lastTaskExecution.value.id
    const [executionResponse, caseResultsResponse] = await Promise.all([
      testTaskService.getExecution(projectId, executionId),
      testTaskService.caseResults(projectId, executionId),
    ])

    lastTaskExecution.value = executionResponse.data ?? lastTaskExecution.value
    const rawCaseResults = toArray<WorkbenchCaseResult>(
      (caseResultsResponse.data as any)?.results ?? caseResultsResponse.data,
    )
    reportCaseResults.value = await hydrateCaseResultReports(projectId, rawCaseResults)
    failureContext.value = buildWorkbenchFailureContext(lastTaskExecution.value, reportCaseResults.value)

    if (reportCaseResults.value.length === 0) {
      Message.warning('执行记录暂无用例结果')
    } else if (!failedEvidence.value) {
      Message.success('报告已加载，未发现失败步骤')
    } else {
      Message.success('已加载失败报告证据')
    }
  } finally {
    reportLoading.value = false
  }
}

async function hydrateCaseResultReports(projectId: number, caseResults: WorkbenchCaseResult[]) {
  return Promise.all(caseResults.map(async item => {
    if (typeof item.report !== 'number') {
      return item
    }

    try {
      const response = await testReportService.get(projectId, item.report)
      return {
        ...item,
        report: response.data ?? item.report,
      }
    } catch {
      return item
    }
  }))
}

async function handleAnalyzeFailure() {
  if (!projectStore.currentProjectId) {
    Message.warning('请先选择项目')
    return
  }

  if (!failureContext.value?.failed_evidence) {
    Message.warning('请先加载含有失败步骤的报告')
    return
  }

  failureAnalysisLoading.value = true
  failureAnalysisError.value = ''

  try {
    const result = await analyzeFailureForWorkbench(Number(projectStore.currentProjectId), failureContext.value)
    failureAnalysis.value = result.analysis
    failureAnalysisSource.value = result.source
    failureAnalysisError.value = result.error || ''
    auditWorkbenchAction({
      source: 'ai',
      tool_name: 'failure_analysis',
      tool_level: 'ai_advice',
      input_summary: `execution:${failureContext.value.report_summary.execution_id}; report:${failureContext.value.failed_evidence.report_id}; step:${failureContext.value.failed_evidence.step_name}`,
      output_summary: `${result.analysis.reason_category}; source=${result.source}`,
      wrote_data: false,
      target_object: failureContext.value.failed_evidence.report_id
        ? `api_test_report:${failureContext.value.failed_evidence.report_id}`
        : `api_task_execution:${failureContext.value.report_summary.execution_id}`,
      confirmed_by_user: false,
      status: result.error ? 'failed' : 'success',
      error_message: result.error || '',
    })

    if (result.source === 'fallback') {
      Message.warning('AI 暂不可用，已生成基础失败分析')
    } else {
      Message.success('已生成 AI 失败分析')
    }
  } finally {
    failureAnalysisLoading.value = false
  }
}

function resetReportState() {
  reportCaseResults.value = []
  failureContext.value = null
  failureAnalysis.value = null
  failureAnalysisSource.value = null
  failureAnalysisError.value = ''
}

function getFailureReasonLabel(category?: FailureReasonCategory) {
  const labels: Record<FailureReasonCategory, string> = {
    assertion_mismatch: '断言不匹配',
    environment_error: '环境错误',
    network_error: '网络错误',
    test_data_error: '测试数据错误',
    service_error: '服务异常',
    unknown: '待确认',
  }

  return category ? labels[category] : '-'
}

function formatDurationValue(value?: number | null) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) {
    return '-'
  }

  return `${Number(value).toFixed(2)}s`
}

function formatEvidenceJson(value: unknown) {
  if (value === null || value === undefined) {
    return '-'
  }

  const text = typeof value === 'string' ? value : JSON.stringify(value, null, 2)
  return text.length > 1200 ? `${text.slice(0, 1200)}...` : text
}

function auditWorkbenchAction(payload: Omit<WorkbenchAuditPayload, 'project_id' | 'started_at' | 'ended_at'>) {
  if (!projectStore.currentProjectId) {
    return
  }

  const timestamp = new Date().toISOString()
  void recordWorkbenchAudit({
    ...payload,
    project_id: Number(projectStore.currentProjectId),
    task_id: payload.task_id || getAuditTaskId(),
    started_at: timestamp,
    ended_at: timestamp,
  }).catch(() => undefined)
}

function getAuditTaskId() {
  if (lastTaskExecution.value?.id) {
    return `api-task-execution:${lastTaskExecution.value.id}`
  }
  if (activeEditorTab.value?.id) {
    return `api-workbench-tab:${activeEditorTab.value.id}`
  }
  return 'api-workbench'
}

function getActiveRequestAuditTarget() {
  const context = apiDetailRef.value?.getCurrentWorkbenchContext?.()
  const interfaceId = context?.request?.interfaceId ?? selectedInterface.value?.id
  if (interfaceId) {
    return `api_interface:${interfaceId}`
  }

  const method = context?.request?.method || activeEditorTab.value?.method || 'GET'
  const url = context?.request?.url || activeEditorTab.value?.url || ''
  return `${method} ${url}`.trim()
}

function getTestPlanCaseCount(plan: ApiTestTaskSuite | null | undefined) {
  const taskCases = (plan as any)?.task_cases ?? (plan as any)?.api_task_cases ?? []
  return Array.isArray(taskCases) ? taskCases.length : 0
}

function getExecutionStatusColor(status?: string) {
  if (status === 'completed') return 'green'
  if (status === 'failed') return 'red'
  if (status === 'canceled') return 'gray'
  if (status === 'running') return 'arcoblue'
  return 'orange'
}

function buildWorkbenchPlanName(baseName: string) {
  const timestamp = new Date().toISOString().replace(/[-:.TZ]/g, '').slice(0, 14)
  const suffix = ` - Plan ${timestamp}`
  return `${baseName.slice(0, Math.max(1, 100 - suffix.length))}${suffix}`
}

function getActiveWorkbenchContext() {
  const context = apiDetailRef.value?.getCurrentWorkbenchContext?.()
  if (!context) {
    Message.warning('当前请求编辑器未就绪')
  }
  return context
}

function hasResponseForAssertions(context: WorkbenchAssertionContext) {
  const responseState = context.response as any
  return Boolean(
    responseState &&
    (responseState.status !== null ||
      responseState.response?.status_code !== undefined ||
      responseState.response?.content !== undefined),
  )
}

function buildTestCaseInterfaceData(savedInterface: ApiInterface, context: WorkbenchAssertionContext) {
  return {
    method: context.request.method || savedInterface.method || 'GET',
    url: context.request.url || savedInterface.url || '',
    headers: context.headers ?? savedInterface.headers ?? [],
    params: context.params ?? savedInterface.params ?? [],
    body: context.body ?? savedInterface.body ?? { type: 'none', content: null },
    extract: context.extract ?? savedInterface.extract ?? {},
    variables: savedInterface.variables ?? {},
    validators: context.validators ?? savedInterface.validators ?? [],
    setup_hooks: context.setupHooks ?? savedInterface.setup_hooks ?? [],
    teardown_hooks: context.teardownHooks ?? savedInterface.teardown_hooks ?? [],
  }
}

function buildWorkbenchTestCaseName(baseName: string) {
  const timestamp = new Date().toISOString().replace(/[-:.TZ]/g, '').slice(0, 14)
  const suffix = ` - Workbench ${timestamp}`
  return `${baseName.slice(0, Math.max(1, 100 - suffix.length))}${suffix}`
}

function normalizeModuleId(moduleValue: unknown) {
  if (typeof moduleValue === 'object' && moduleValue !== null && 'id' in moduleValue) {
    return normalizeModuleId((moduleValue as { id?: unknown }).id)
  }
  const moduleId = Number(moduleValue)
  return Number.isFinite(moduleId) && moduleId > 0 ? moduleId : undefined
}

function flattenModules(items: ApiModule[], level = 0): FlatModule[] {
  return items.flatMap(module => [
    { ...module, level },
    ...flattenModules(module.children ?? [], level + 1),
  ])
}

function findModuleById(items: ApiModule[], moduleId: number): ApiModule | undefined {
  for (const module of items) {
    if (module.id === moduleId) {
      return module
    }
    const childMatch = findModuleById(module.children ?? [], moduleId)
    if (childMatch) {
      return childMatch
    }
  }
  return undefined
}

function methodClass(method?: string | null) {
  return `method-${(method || 'GET').toLowerCase()}`
}
</script>

<template>
  <div class="api-workbench">
    <section class="workbench-topbar">
      <div class="workbench-context">
        <a-select
          :model-value="selectedProjectId"
          :options="projectOptions"
          placeholder="选择项目"
          size="large"
          class="context-select"
          @change="handleProjectChange"
        />
        <a-select
          :model-value="environmentStore.currentEnvironmentId"
          :options="environmentOptions"
          placeholder="选择环境"
          allow-clear
          size="large"
          class="context-select"
          @change="handleEnvironmentChange"
        />
      </div>

      <div class="workbench-actions">
        <a-tag v-if="hasUnsavedChanges" color="orange">未保存</a-tag>
        <a-button size="large" @click="projectStore.currentProjectId && handleRefresh()">
          <template #icon><icon-refresh /></template>
        </a-button>
        <a-button type="primary" size="large" @click="handleCreateRequest">
          <template #icon><icon-plus /></template>
          新请求
        </a-button>
      </div>
    </section>

    <a-alert
      v-if="errorMessage"
      type="error"
      :content="errorMessage"
      closable
      class="workbench-alert"
      @close="errorMessage = ''"
    />

    <a-modal
      v-model:visible="unsavedDialogVisible"
      title="当前请求有未保存变更"
      :footer="false"
      :mask-closable="false"
      unmount-on-close
    >
      <p class="unsaved-dialog-copy">
        切换后当前请求草稿会丢失。可以先保存为接口，或放弃变更后继续。
      </p>
      <div class="unsaved-dialog-actions">
        <a-button @click="closeUnsavedDialog">取消</a-button>
        <a-button status="danger" @click="handleDiscardUnsavedAndContinue">放弃切换</a-button>
        <a-button type="primary" :loading="savingBeforeNavigate" @click="handleSaveUnsavedAndContinue">
          保存并继续
        </a-button>
      </div>
    </a-modal>

    <div v-if="!currentProject" class="workbench-empty">
      <a-empty description="请先选择项目" />
    </div>

    <a-spin v-else :loading="loading" class="workbench-body">
      <div class="workbench-grid">
        <aside class="resource-pane">
          <div class="pane-header">
            <div>
              <h2>API 资源</h2>
              <p>{{ interfaces.length }} 个接口</p>
            </div>
          </div>

          <div class="resource-list">
            <section
              v-for="section in moduleSections"
              :key="section.module.id"
              class="resource-section"
            >
              <button
                class="module-row"
                :class="{ active: selectedModuleId === section.module.id && !selectedInterface }"
                :style="{ paddingLeft: `${12 + section.module.level * 14}px` }"
                @click="handleModuleSelect(section.module)"
              >
                {{ section.module.name }}
                <span>{{ section.interfaces.length }}</span>
              </button>
              <button
                v-for="api in section.interfaces"
                :key="api.id"
                class="interface-row"
                :class="{ active: selectedInterface?.id === api.id }"
                @click="handleInterfaceSelect(api)"
              >
                <span class="method-pill" :class="methodClass(api.method)">{{ api.method || 'GET' }}</span>
                <span class="interface-name">{{ api.name }}</span>
              </button>
            </section>

            <section v-if="ungroupedInterfaces.length" class="resource-section">
              <div class="module-row module-row--static">未分组 <span>{{ ungroupedInterfaces.length }}</span></div>
              <button
                v-for="api in ungroupedInterfaces"
                :key="api.id"
                class="interface-row"
                :class="{ active: selectedInterface?.id === api.id }"
                @click="handleInterfaceSelect(api)"
              >
                <span class="method-pill" :class="methodClass(api.method)">{{ api.method || 'GET' }}</span>
                <span class="interface-name">{{ api.name }}</span>
              </button>
            </section>

            <a-empty
              v-if="!loading && interfaces.length === 0 && flattenedModules.length === 0"
              description="暂无 API 资源"
            />
          </div>
        </aside>

        <main class="request-pane">
          <ApiDetail
            ref="apiDetailRef"
            :key="detailKey"
            :modules="modules"
            :selected-module="selectedModule"
            :interface="selectedInterface"
            class="workbench-detail"
            @refresh="handleRefresh"
            @update:interface="handleInterfaceUpdated"
          />
        </main>

        <aside class="ai-pane">
          <div class="pane-header">
            <div>
              <h2>AI 建议</h2>
              <p>{{ currentEnvironment?.name || '未选择环境' }}</p>
            </div>
            <icon-robot />
          </div>

          <div class="ai-card">
            <div class="ai-card-title">
              <icon-thunderbolt />
              断言建议
            </div>
            <a-space direction="vertical" fill size="small">
              <a-button
                long
                type="primary"
                :loading="assertionLoading"
                @click="handleGenerateAssertions"
              >
                <template #icon><icon-send /></template>
                生成建议
              </a-button>

              <a-tag v-if="assertionSource" :color="assertionSource === 'ai' ? 'arcoblue' : 'orange'">
                {{ assertionSource === 'ai' ? 'AI 建议' : '基础建议' }}
              </a-tag>

              <a-alert
                v-if="assertionError"
                type="warning"
                :content="assertionError"
                show-icon
              />

              <a-empty v-if="!assertionLoading && assertionSuggestions.length === 0" description="暂无断言建议" />

              <a-checkbox-group
                v-else
                v-model="selectedAssertionIds"
                class="suggestion-list"
              >
                <label
                  v-for="suggestion in assertionSuggestions"
                  :key="suggestion.id"
                  class="suggestion-item"
                >
                  <a-checkbox :value="suggestion.id" />
                  <span class="suggestion-main">
                    <span class="suggestion-expression">
                      {{ suggestion.operator }} {{ suggestion.field_path }}
                    </span>
                    <span class="suggestion-value">{{ suggestion.value_type }}: {{ suggestion.expected_value }}</span>
                    <span class="suggestion-reason">{{ suggestion.reason }}</span>
                  </span>
                </label>
              </a-checkbox-group>

              <a-button
                long
                :disabled="selectedAssertions.length === 0"
                @click="handleApplySelectedAssertions"
              >
                <template #icon><icon-check /></template>
                应用选中断言
              </a-button>
            </a-space>
          </div>

          <div class="ai-card">
            <div class="ai-card-title">
              <icon-save />
              保存用例
            </div>
            <a-space direction="vertical" fill size="small">
              <a-button
                long
                type="primary"
                :loading="saveCaseLoading"
                @click="handleSaveAsTestCase"
              >
                <template #icon><icon-save /></template>
                保存为 API 用例
              </a-button>
              <a-button
                v-if="lastSavedTestCase"
                long
                @click="openLastSavedTestCase"
              >
                打开 {{ lastSavedTestCase.name }}
              </a-button>
            </a-space>
          </div>

          <div class="ai-card">
            <div class="ai-card-title">
              <icon-thunderbolt />
              测试计划
            </div>
            <a-spin :loading="testPlanLoading" class="plan-spin">
              <a-space direction="vertical" fill size="small">
                <a-select
                  v-model="selectedTestPlanId"
                  :options="testPlanOptions"
                  placeholder="选择测试计划"
                  allow-clear
                />

                <div v-if="selectedTestPlan" class="plan-meta">
                  <span>{{ getTestPlanCaseCount(selectedTestPlan) }} 个用例</span>
                  <span>fail_fast={{ selectedTestPlan.fail_fast ? 'true' : 'false' }}</span>
                </div>
                <a-empty v-else-if="!testPlanLoading && testPlans.length === 0" description="暂无测试计划" />

                <a-button
                  long
                  :loading="testPlanActionLoading"
                  :disabled="!lastSavedTestCase || !selectedTestPlan"
                  @click="handleAddSavedCaseToPlan"
                >
                  <template #icon><icon-plus /></template>
                  加入当前用例
                </a-button>

                <a-button
                  long
                  :loading="testPlanActionLoading"
                  :disabled="!lastSavedTestCase"
                  @click="handleCreateMinimalPlanAndAddCase"
                >
                  <template #icon><icon-plus /></template>
                  新建计划并加入
                </a-button>

                <a-button
                  long
                  type="primary"
                  :loading="testPlanActionLoading"
                  :disabled="!selectedTestPlan"
                  @click="handleRunSelectedPlan"
                >
                  <template #icon><icon-send /></template>
                  执行测试计划
                </a-button>

                <a-alert
                  v-if="lastTaskExecution"
                  type="info"
                  show-icon
                >
                  <template #title>
                    执行 #{{ lastTaskExecution.id }}
                    <a-tag :color="getExecutionStatusColor(lastTaskExecution.status)">
                      {{ lastTaskExecution.status }}
                    </a-tag>
                  </template>
                  <a-space wrap size="mini">
                    <a-button size="mini" @click="openLastTaskExecution">查看执行</a-button>
                    <a-button size="mini" @click="openLastTaskExecutionResults">执行结果</a-button>
                    <a-button size="mini" :loading="reportLoading" @click="handleRefreshLastExecutionReport">
                      刷新报告
                    </a-button>
                  </a-space>
                </a-alert>
              </a-space>
            </a-spin>
          </div>

          <div class="ai-card">
            <div class="ai-card-title">
              <icon-robot />
              失败分析
            </div>
            <a-spin :loading="reportLoading" class="plan-spin">
              <a-space direction="vertical" fill size="small">
                <a-button
                  long
                  :disabled="!lastTaskExecution"
                  :loading="reportLoading"
                  @click="handleRefreshLastExecutionReport"
                >
                  <template #icon><icon-refresh /></template>
                  加载执行报告
                </a-button>

                <div v-if="reportSummary" class="report-summary-grid">
                  <div>
                    <span>成功</span>
                    <strong>{{ reportSummary.success_count }}</strong>
                  </div>
                  <div>
                    <span>失败</span>
                    <strong>{{ reportSummary.fail_count }}</strong>
                  </div>
                  <div>
                    <span>错误</span>
                    <strong>{{ reportSummary.error_count }}</strong>
                  </div>
                  <div>
                    <span>耗时</span>
                    <strong>{{ formatDurationValue(reportSummary.duration) }}</strong>
                  </div>
                </div>

                <div v-if="failedEvidence" class="failure-facts">
                  <div class="failure-facts-header">
                    <div>
                      <span class="failure-eyebrow">报告事实</span>
                      <strong>{{ failedEvidence.step_name || failedEvidence.testcase_name }}</strong>
                    </div>
                    <a-tag color="red">{{ failedEvidence.case_status || 'failure' }}</a-tag>
                  </div>

                  <div class="failure-meta">
                    <span>用例：{{ failedEvidence.testcase_name || '-' }}</span>
                    <span>报告：{{ failedEvidence.report_name || failedEvidence.report_id || '-' }}</span>
                    <span>步骤耗时：{{ formatDurationValue(failedEvidence.elapsed) }}</span>
                  </div>

                  <a-tabs size="mini" class="failure-tabs">
                    <a-tab-pane key="request" title="Request">
                      <pre>{{ formatEvidenceJson(failedEvidence.request) }}</pre>
                    </a-tab-pane>
                    <a-tab-pane key="response" title="Response">
                      <pre>{{ formatEvidenceJson(failedEvidence.response) }}</pre>
                    </a-tab-pane>
                    <a-tab-pane key="assertion" title="Assert">
                      <pre>{{ formatEvidenceJson(failedEvidence.assertion_result) }}</pre>
                    </a-tab-pane>
                    <a-tab-pane key="log" title="Log">
                      <pre>{{ failedEvidence.log_summary || failedEvidence.error_message || '-' }}</pre>
                    </a-tab-pane>
                  </a-tabs>

                  <a-space wrap size="mini">
                    <a-button size="mini" :disabled="!failedEvidence.report_id" @click="openFailedReport">
                      完整报告
                    </a-button>
                    <a-button size="mini" @click="openLastTaskExecutionResults">执行结果</a-button>
                  </a-space>
                </div>
                <a-empty v-else-if="reportSummary" description="本次报告没有失败步骤" />
                <a-empty v-else description="暂无报告事实" />

                <a-button
                  long
                  type="primary"
                  :disabled="!failedEvidence"
                  :loading="failureAnalysisLoading"
                  @click="handleAnalyzeFailure"
                >
                  <template #icon><icon-send /></template>
                  生成失败分析
                </a-button>

                <a-tag v-if="failureAnalysisSource" :color="failureAnalysisSource === 'ai' ? 'arcoblue' : 'orange'">
                  {{ failureAnalysisSource === 'ai' ? 'AI 建议，不修改报告事实' : '基础建议，不修改报告事实' }}
                </a-tag>

                <a-alert
                  v-if="failureAnalysisError"
                  type="warning"
                  :content="failureAnalysisError"
                  show-icon
                />

                <div v-if="failureAnalysis" class="analysis-advice">
                  <div class="analysis-advice-head">
                    <span>{{ getFailureReasonLabel(failureAnalysis.reason_category) }}</span>
                    <a-tag size="small">confidence {{ Math.round(failureAnalysis.confidence * 100) }}%</a-tag>
                  </div>
                  <p>{{ failureAnalysis.summary }}</p>
                  <div v-if="failureAnalysis.evidence.length" class="analysis-list">
                    <strong>依据</strong>
                    <span v-for="item in failureAnalysis.evidence" :key="item">{{ item }}</span>
                  </div>
                  <div class="analysis-list">
                    <strong>建议</strong>
                    <span v-for="item in failureAnalysis.suggested_next_steps" :key="item">{{ item }}</span>
                  </div>
                </div>
              </a-space>
            </a-spin>
          </div>
        </aside>
      </div>
    </a-spin>
  </div>
</template>

<style scoped>
.api-workbench {
  display: flex;
  flex-direction: column;
  gap: 12px;
  height: 100%;
  min-height: 0;
  padding: 12px;
  background: var(--color-bg-2);
  color: var(--color-text-1);
}

.workbench-topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 12px;
  border: 1px solid var(--color-border-2);
  background: var(--color-bg-1);
}

.workbench-context,
.workbench-actions {
  display: flex;
  align-items: center;
  gap: 10px;
}

.context-select {
  width: 240px;
}

.workbench-alert {
  flex-shrink: 0;
}

.workbench-empty {
  display: flex;
  align-items: center;
  justify-content: center;
  flex: 1;
  min-height: 320px;
  border: 1px solid var(--color-border-2);
  background: var(--color-bg-1);
}

.unsaved-dialog-copy {
  margin: 0;
  color: var(--color-text-2);
  line-height: 1.6;
}

.unsaved-dialog-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 20px;
}

.workbench-body {
  flex: 1;
  min-height: 0;
}

.workbench-body :deep(.arco-spin-children) {
  height: 100%;
  min-height: 0;
}

.workbench-grid {
  display: grid;
  grid-template-columns: minmax(220px, 280px) minmax(0, 1fr) minmax(240px, 300px);
  gap: 12px;
  height: 100%;
  min-height: 0;
}

.resource-pane,
.request-pane,
.ai-pane {
  min-height: 0;
  border: 1px solid var(--color-border-2);
  background: var(--color-bg-1);
}

.resource-pane,
.ai-pane {
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.request-pane {
  overflow: hidden;
}

.workbench-detail {
  height: 100%;
}

.pane-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-height: 60px;
  padding: 12px;
  border-bottom: 1px solid var(--color-border-2);
}

.pane-header h2 {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
}

.pane-header p {
  margin: 4px 0 0;
  color: var(--color-text-3);
  font-size: 12px;
}

.resource-list {
  flex: 1;
  min-height: 0;
  overflow: auto;
  padding: 8px;
}

.resource-section + .resource-section {
  margin-top: 8px;
}

.module-row,
.interface-row {
  width: 100%;
  min-width: 0;
  border: 0;
  background: transparent;
  color: var(--color-text-1);
  cursor: pointer;
  text-align: left;
}

.module-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  min-height: 34px;
  padding: 0 10px;
  color: var(--color-text-2);
  font-size: 13px;
  font-weight: 600;
}

.module-row--static {
  cursor: default;
}

.module-row.active,
.module-row:hover,
.interface-row.active,
.interface-row:hover {
  background: rgba(var(--primary-6), 0.09);
}

.interface-row {
  display: grid;
  grid-template-columns: 52px minmax(0, 1fr);
  align-items: center;
  gap: 8px;
  min-height: 36px;
  padding: 0 10px 0 18px;
  border-radius: 4px;
}

.method-pill {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 20px;
  border-radius: 3px;
  color: #fff;
  font-size: 11px;
  font-weight: 700;
}

.method-get { background: #2563eb; }
.method-post { background: #16a34a; }
.method-put { background: #ea580c; }
.method-delete { background: #dc2626; }
.method-patch { background: #9333ea; }

.interface-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 13px;
}

.ai-pane {
  padding-bottom: 12px;
}

.ai-card {
  margin: 12px 12px 0;
  padding: 12px;
  border: 1px solid var(--color-border-2);
  background: var(--color-fill-1);
}

.ai-card-title {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 10px;
  font-size: 13px;
  font-weight: 600;
}

.suggestion-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  max-height: 280px;
  overflow: auto;
}

.suggestion-item {
  display: grid;
  grid-template-columns: 20px minmax(0, 1fr);
  gap: 8px;
  align-items: flex-start;
  padding: 8px;
  border: 1px solid var(--color-border-2);
  background: var(--color-bg-1);
  cursor: pointer;
}

.suggestion-main {
  display: flex;
  flex-direction: column;
  min-width: 0;
  gap: 4px;
}

.suggestion-expression,
.suggestion-value,
.suggestion-reason {
  min-width: 0;
  overflow-wrap: anywhere;
}

.suggestion-expression {
  color: var(--color-text-1);
  font-size: 12px;
  font-weight: 600;
}

.suggestion-value {
  color: var(--color-text-2);
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", monospace;
  font-size: 11px;
}

.suggestion-reason {
  color: var(--color-text-3);
  font-size: 12px;
  line-height: 1.4;
}

.plan-spin :deep(.arco-spin-children) {
  width: 100%;
}

.plan-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  color: var(--color-text-3);
  font-size: 12px;
}

.report-summary-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}

.report-summary-grid > div {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  padding: 8px;
  border: 1px solid var(--color-border-2);
  background: var(--color-bg-1);
}

.report-summary-grid span,
.failure-eyebrow,
.failure-meta,
.analysis-list strong {
  color: var(--color-text-3);
  font-size: 11px;
}

.report-summary-grid strong {
  color: var(--color-text-1);
  font-size: 14px;
}

.failure-facts,
.analysis-advice {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
  padding: 10px;
  border: 1px solid var(--color-border-2);
  background: var(--color-bg-1);
}

.failure-facts-header,
.analysis-advice-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
}

.failure-facts-header > div {
  display: flex;
  flex-direction: column;
  min-width: 0;
  gap: 2px;
}

.failure-facts-header strong,
.analysis-advice-head span {
  min-width: 0;
  overflow-wrap: anywhere;
  color: var(--color-text-1);
  font-size: 12px;
}

.failure-meta {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}

.failure-meta span,
.analysis-list span,
.analysis-advice p {
  min-width: 0;
  overflow-wrap: anywhere;
}

.failure-tabs pre {
  max-height: 180px;
  margin: 0;
  overflow: auto;
  padding: 8px;
  border: 1px solid var(--color-border-2);
  background: var(--color-fill-1);
  color: var(--color-text-2);
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", monospace;
  font-size: 11px;
  line-height: 1.45;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.analysis-advice p {
  margin: 0;
  color: var(--color-text-2);
  font-size: 12px;
  line-height: 1.5;
}

.analysis-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.analysis-list span {
  color: var(--color-text-2);
  font-size: 12px;
  line-height: 1.45;
}

@media (max-width: 1100px) {
  .workbench-grid {
    grid-template-columns: minmax(200px, 260px) minmax(0, 1fr);
  }

  .ai-pane {
    display: none;
  }
}

@media (max-width: 760px) {
  .api-workbench {
    padding: 8px;
  }

  .workbench-topbar,
  .workbench-context,
  .workbench-actions {
    align-items: stretch;
    flex-direction: column;
  }

  .context-select {
    width: 100%;
  }

  .workbench-grid {
    grid-template-columns: 1fr;
  }

  .resource-pane {
    min-height: 220px;
  }
}
</style>
