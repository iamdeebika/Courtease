import type { ApiMessage } from '../types';
import type { LawPagesDto, LawResultDto, LawSearchDto, SavedPrecedentDto } from '../types/api';
import { api } from './api';

export const lawService = {
  async search(q: string, kind = '', offset = 0): Promise<LawSearchDto> {
    const { data } = await api.get<LawSearchDto>('/law/search', {
      params: { q, kind, offset },
    });
    return data;
  },

  async getPages(docId: string, after = 0, limit = 3): Promise<LawPagesDto> {
    const { data } = await api.get<LawPagesDto>(`/law/document/${encodeURIComponent(docId)}/pages`, {
      params: { after, limit },
    });
    return data;
  },

  async listPrecedents(caseId = -1): Promise<SavedPrecedentDto[]> {
    const { data } = await api.get<SavedPrecedentDto[]>('/precedents', {
      params: { case_id: caseId },
    });
    return data;
  },

  async savePrecedent(caseId: number, item: LawResultDto, note = ''): Promise<SavedPrecedentDto> {
    const { data } = await api.post<SavedPrecedentDto>('/precedents', {
      case_id: caseId,
      ref: item.ref,
      title: item.title,
      court: item.court,
      kind: item.kind,
      date: item.date,
      snippet: item.snippet,
      page: item.page,
      source_url: item.source_url,
      page_url: item.page_url,
      note,
    });
    return data;
  },

  async saveManualPrecedent(payload: {
    case_id: number;
    title: string;
    citation: string;
    court: string;
    date: string;
    summary: string;
    source_url: string;
    note: string;
  }): Promise<SavedPrecedentDto> {
    const { data } = await api.post<SavedPrecedentDto>('/precedents/manual', payload);
    return data;
  },

  async deletePrecedent(id: number): Promise<ApiMessage> {
    const { data } = await api.delete<ApiMessage>(`/precedents/${id}`);
    return data;
  },
};
