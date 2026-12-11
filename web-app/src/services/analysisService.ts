import type { ApiMessage } from '../types';
import type {
  DocPagesDto,
  FlagsDto,
  HistoryDto,
  IssuesDto,
  PapersDto,
  ReadingDto,
  SummaryDto,
  TimelineDto,
} from '../types/api';
import { api, downloadProtectedFile, openProtectedFile } from './api';

export const analysisService = {
  async getReading(caseId: number): Promise<ReadingDto> {
    const { data } = await api.get<ReadingDto>(`/cases/${caseId}/reading`);
    return data;
  },

  async startReading(caseId: number, force = false): Promise<ReadingDto> {
    const { data } = await api.post<ReadingDto>(`/cases/${caseId}/reading`, null, {
      params: { force },
    });
    return data;
  },

  async getDocPages(docId: number): Promise<DocPagesDto> {
    const { data } = await api.get<DocPagesDto>(`/docs/${docId}/pages`);
    return data;
  },

  async getTimeline(caseId: number): Promise<TimelineDto> {
    const { data } = await api.get<TimelineDto>(`/cases/${caseId}/timeline`);
    return data;
  },

  async getIssues(caseId: number): Promise<IssuesDto> {
    const { data } = await api.get<IssuesDto>(`/cases/${caseId}/issues`);
    return data;
  },

  async getFlags(caseId: number): Promise<FlagsDto> {
    const { data } = await api.get<FlagsDto>(`/cases/${caseId}/flags`);
    return data;
  },

  async getSummary(caseId: number): Promise<SummaryDto> {
    const { data } = await api.get<SummaryDto>(`/cases/${caseId}/summary`);
    return data;
  },

  async markSeen(caseId: number): Promise<ApiMessage> {
    const { data } = await api.post<ApiMessage>(`/cases/${caseId}/analysis/seen`);
    return data;
  },

  async getPapers(caseId: number): Promise<PapersDto> {
    const { data } = await api.get<PapersDto>(`/cases/${caseId}/papers`);
    return data;
  },

  async getHistory(caseId: number): Promise<HistoryDto> {
    const { data } = await api.get<HistoryDto>(`/cases/${caseId}/history`);
    return data;
  },

  openReportPdf(caseId: number): Promise<void> {
    return openProtectedFile(`/cases/${caseId}/report`);
  },

  downloadReportPdf(caseId: number, filename = `CourtEase_Report_${caseId}.pdf`): Promise<void> {
    return downloadProtectedFile(`/cases/${caseId}/report`, filename);
  },

  openNoticePdf(caseId: number): Promise<void> {
    return openProtectedFile(`/cases/${caseId}/notice.pdf`);
  },

  downloadNoticePdf(caseId: number, filename = `CourtEase_Notice_${caseId}.pdf`): Promise<void> {
    return downloadProtectedFile(`/cases/${caseId}/notice.pdf`, filename);
  },

  openOrderPdf(orderId: number): Promise<void> {
    return openProtectedFile(`/orders/${orderId}/pdf`);
  },

  downloadOrderPdf(orderId: number, filename = `CourtEase_Order_${orderId}.pdf`): Promise<void> {
    return downloadProtectedFile(`/orders/${orderId}/pdf`, filename);
  },
};
