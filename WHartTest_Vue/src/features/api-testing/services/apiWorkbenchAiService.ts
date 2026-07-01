import { sendChatMessage } from '@/features/langgraph/services/chatService'
import {
  buildAssertionSuggestionPrompt,
  extractAssertionSuggestionsFromText,
  generateFallbackAssertionSuggestions,
  maskSensitiveWorkbenchContext,
  type WorkbenchAssertionContext,
  type WorkbenchAssertionSuggestion,
} from '../utils/apiWorkbenchAssertions'
import {
  buildFailureAnalysisPrompt,
  extractFailureAnalysisFromText,
  generateFallbackFailureAnalysis,
  type WorkbenchFailureAnalysis,
  type WorkbenchFailureContext,
} from '../utils/apiWorkbenchFailureAnalysis'

export interface AssertionSuggestionResult {
  suggestions: WorkbenchAssertionSuggestion[]
  source: 'ai' | 'fallback'
  maskedContext: WorkbenchAssertionContext
  rawText?: string
  error?: string
}

export interface FailureAnalysisResult {
  analysis: WorkbenchFailureAnalysis
  source: 'ai' | 'fallback'
  maskedContext: WorkbenchFailureContext
  rawText?: string
  error?: string
}

export async function suggestAssertionsForWorkbench(
  projectId: number,
  context: WorkbenchAssertionContext,
): Promise<AssertionSuggestionResult> {
  const maskedContext = maskSensitiveWorkbenchContext(context)
  const message = buildAssertionSuggestionPrompt(maskedContext)

  try {
    const response = await sendChatMessage({
      message,
      project_id: String(projectId),
      session_id: `api-workbench-assertions-${Date.now()}`,
      use_knowledge_base: false,
    })

    if (response.status !== 'success') {
      throw new Error(response.message || 'AI assertion suggestion failed')
    }

    const rawText = response.data?.llm_response ?? ''
    const suggestions = extractAssertionSuggestionsFromText(rawText)

    if (suggestions.length === 0) {
      throw new Error('AI response did not contain valid assertion suggestions')
    }

    return {
      suggestions,
      source: 'ai',
      maskedContext,
      rawText,
    }
  } catch (error: any) {
    return {
      suggestions: generateFallbackAssertionSuggestions(maskedContext),
      source: 'fallback',
      maskedContext,
      error: error?.message || 'AI assertion suggestion failed',
    }
  }
}

export async function analyzeFailureForWorkbench(
  projectId: number,
  context: WorkbenchFailureContext,
): Promise<FailureAnalysisResult> {
  const maskedContext = maskSensitiveWorkbenchContext(context)
  const message = buildFailureAnalysisPrompt(maskedContext)

  try {
    const response = await sendChatMessage({
      message,
      project_id: String(projectId),
      session_id: `api-workbench-failure-${Date.now()}`,
      use_knowledge_base: false,
    })

    if (response.status !== 'success') {
      throw new Error(response.message || 'AI failure analysis failed')
    }

    const rawText = response.data?.llm_response ?? ''
    const analysis = extractFailureAnalysisFromText(rawText)

    if (!analysis) {
      throw new Error('AI response did not contain valid failure analysis')
    }

    return {
      analysis,
      source: 'ai',
      maskedContext,
      rawText,
    }
  } catch (error: any) {
    return {
      analysis: generateFallbackFailureAnalysis(maskedContext),
      source: 'fallback',
      maskedContext,
      error: error?.message || 'AI failure analysis failed',
    }
  }
}
