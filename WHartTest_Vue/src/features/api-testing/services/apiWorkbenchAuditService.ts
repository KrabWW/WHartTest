import { request } from '@/utils/request'

export type WorkbenchAuditStatus = 'success' | 'failed'

export interface WorkbenchAuditPayload {
  task_id?: string
  project_id?: number | null
  source: 'ai' | 'mcp' | 'workbench'
  tool_name: string
  tool_level: string
  input_summary?: string
  output_summary?: string
  wrote_data: boolean
  target_object?: string
  confirmed_by_user: boolean
  started_at?: string
  ended_at?: string
  status: WorkbenchAuditStatus
  error_message?: string
}

export async function recordWorkbenchAudit(payload: WorkbenchAuditPayload) {
  return request({
    url: '/lg/ai-tool-audits/',
    method: 'POST',
    data: {
      ...payload,
      input_summary: truncateAuditText(payload.input_summary),
      output_summary: truncateAuditText(payload.output_summary),
      error_message: truncateAuditText(payload.error_message),
    },
  })
}

function truncateAuditText(value?: string) {
  return String(value ?? '').slice(0, 2000)
}
