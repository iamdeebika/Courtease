import type { ApiMessage } from '../types';
import type {
  CaseDto,
  CaseSavePayload,
  JoinPayload,
  PreviewDto,
  SyncCasesDto,
} from '../types/api';
import { api } from './api';

export const casesService = {
  async sync(): Promise<SyncCasesDto> {
    const { data } = await api.get<SyncCasesDto>('/sync/cases');
    return data;
  },

  async create(payload: CaseSavePayload): Promise<CaseDto> {
    const { data } = await api.post<CaseDto>('/cases', payload);
    return data;
  },

  async update(id: number, payload: CaseSavePayload): Promise<CaseDto> {
    const { data } = await api.put<CaseDto>(`/cases/${id}`, payload);
    return data;
  },

  async remove(id: number): Promise<ApiMessage> {
    const { data } = await api.delete<ApiMessage>(`/cases/${id}`);
    return data;
  },

  async fileCase(id: number): Promise<CaseDto> {
    const { data } = await api.post<CaseDto>(`/cases/${id}/file`);
    return data;
  },

  async previewByCode(code: string): Promise<PreviewDto> {
    const { data } = await api.get<PreviewDto>(`/cases/by-code/${encodeURIComponent(code)}`);
    return data;
  },

  async join(payload: JoinPayload): Promise<CaseDto> {
    const { data } = await api.post<CaseDto>('/cases/join', payload);
    return data;
  },

  async joinWithFile(code: string, file: File, pages = 1): Promise<CaseDto> {
    const formData = new FormData();
    formData.append('code', code);
    formData.append('pages', String(pages));
    formData.append('file', file);

    const { data } = await api.post<CaseDto>('/cases/join-file', formData, {
      headers: { 'Content-Type': undefined },
      timeout: 60000,
    });
    return data;
  },
};
