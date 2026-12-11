import type {
  OutcomeAnalysisFullDto,
  OutcomeAnalysisStatusDto,
  OutcomeAnalysisSummaryItemDto,
  StartOutcomeAnalysisDto,
} from '../types/api';
import { api, downloadProtectedFile } from './api';

export const outcomeInsightsService = {
  async start(caseId: number, selectedPrecedentIds?: number[], retryAnalysisId?: number | null): Promise<StartOutcomeAnalysisDto> {
    const body: Record<string, unknown> = {};
    if (selectedPrecedentIds) body.selected_precedent_ids = selectedPrecedentIds;
    if (retryAnalysisId) body.retry_analysis_id = retryAnalysisId;
    const { data } = await api.post<StartOutcomeAnalysisDto>(
      `/cases/${caseId}/outcome-analysis`,
      Object.keys(body).length > 0 ? body : undefined,
    );
    return data;
  },

  async getStatus(analysisId: number): Promise<OutcomeAnalysisStatusDto> {
    const { data } = await api.get<OutcomeAnalysisStatusDto>(`/outcome-analysis/${analysisId}/status`);
    return data;
  },

  async getFull(analysisId: number): Promise<OutcomeAnalysisFullDto> {
    const { data } = await api.get<OutcomeAnalysisFullDto>(`/outcome-analysis/${analysisId}`);
    return data;
  },

  async getLatest(caseId: number): Promise<OutcomeAnalysisFullDto | null> {
    const { data } = await api.get<{ analysis: OutcomeAnalysisFullDto | null }>(
      `/cases/${caseId}/outcome-analysis/latest`,
    );
    return data.analysis;
  },

  async listHistory(caseId: number): Promise<OutcomeAnalysisSummaryItemDto[]> {
    const { data } = await api.get<{ items: OutcomeAnalysisSummaryItemDto[] }>(
      `/cases/${caseId}/outcome-analysis`,
    );
    return data.items;
  },

  async saveNotes(analysisId: number, lawyerNotes: string): Promise<{ id: number; lawyer_notes: string }> {
    const { data } = await api.patch<{ id: number; lawyer_notes: string }>(
      `/outcome-analysis/${analysisId}/notes`,
      { lawyer_notes: lawyerNotes },
    );
    return data;
  },

  async downloadPdf(analysisId: number): Promise<void> {
    await downloadProtectedFile(`/outcome-analysis/${analysisId}/pdf`, `courtease_outcome_insights_${analysisId}.pdf`);
  },
};
