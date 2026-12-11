import type { ApiMessage } from '../types';
import type { DocCreatePayload, DocDto, IntegrityCheckDto } from '../types/api';
import { api, downloadProtectedFile, fetchProtectedBlob, openProtectedFile } from './api';

export const documentsService = {
  async addMetadata(caseId: number, payload: DocCreatePayload): Promise<DocDto> {
    const { data } = await api.post<DocDto>(`/cases/${caseId}/docs`, payload);
    return data;
  },

  async uploadFile(caseId: number, docType: string, file: File, pages = 1): Promise<DocDto> {
    const formData = new FormData();
    formData.append('doc_type', docType);
    formData.append('pages', String(pages));
    formData.append('file', file);

    const { data } = await api.post<DocDto>(`/cases/${caseId}/upload`, formData, {
      headers: { 'Content-Type': undefined },
      timeout: 60000,
    });
    return data;
  },

  async remove(docId: number): Promise<ApiMessage> {
    const { data } = await api.delete<ApiMessage>(`/docs/${docId}`);
    return data;
  },

  async fileDoc(docId: number): Promise<DocDto> {
    const { data } = await api.post<DocDto>(`/docs/${docId}/file`);
    return data;
  },

  async checkIntegrity(docId: number): Promise<IntegrityCheckDto> {
    const { data } = await api.get<IntegrityCheckDto>(`/docs/${docId}/integrity`);
    return data;
  },

  getContentBlob(docId: number): Promise<Blob> {
    return fetchProtectedBlob(`/docs/${docId}/content`);
  },

  openContent(docId: number): Promise<void> {
    return openProtectedFile(`/docs/${docId}/content`);
  },

  downloadContent(docId: number, filename: string): Promise<void> {
    return downloadProtectedFile(`/docs/${docId}/content`, filename);
  },
};
