import type { ApiMessage } from '../types';
import type { CaseDto, NoteDto, OrderCreatePayload, OrderDto } from '../types/api';
import { api } from './api';

export const judgeService = {
  async startReview(caseId: number): Promise<CaseDto> {
    const { data } = await api.post<CaseDto>(`/judge/cases/${caseId}/review`);
    return data;
  },

  async issueOrder(caseId: number, payload: OrderCreatePayload): Promise<OrderDto> {
    const { data } = await api.post<OrderDto>(`/judge/cases/${caseId}/orders`, payload);
    return data;
  },

  async closeCase(caseId: number, reason: string): Promise<CaseDto> {
    const { data } = await api.post<CaseDto>(`/judge/cases/${caseId}/close`, { reason });
    return data;
  },

  async recuse(caseId: number, reason: string): Promise<CaseDto> {
    const { data } = await api.post<CaseDto>(`/judge/cases/${caseId}/recuse`, { reason });
    return data;
  },

  async addNote(caseId: number, text: string): Promise<NoteDto> {
    const { data } = await api.post<NoteDto>(`/judge/cases/${caseId}/notes`, { text });
    return data;
  },

  async deleteNote(noteId: number): Promise<ApiMessage> {
    const { data } = await api.delete<ApiMessage>(`/judge/notes/${noteId}`);
    return data;
  },
};
