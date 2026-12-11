import type { ApiMessage } from '../types';
import type { AuditDto, CaseDto, ReportDto, UserDto } from '../types/api';
import { api } from './api';

export const registryService = {
  async approveAccount(userId: number, court = '', courtroom = ''): Promise<UserDto> {
    const { data } = await api.post<UserDto>(`/registry/accounts/${userId}/approve`, {
      court,
      courtroom,
    });
    return data;
  },

  async rejectAccount(userId: number, reason: string): Promise<UserDto> {
    const { data } = await api.post<UserDto>(`/registry/accounts/${userId}/reject`, { reason });
    return data;
  },

  async suspendAccount(userId: number, reason: string): Promise<UserDto> {
    const { data } = await api.post<UserDto>(`/registry/accounts/${userId}/suspend`, { reason });
    return data;
  },

  async reinstateAccount(userId: number): Promise<UserDto> {
    const { data } = await api.post<UserDto>(`/registry/accounts/${userId}/reinstate`);
    return data;
  },

  async auditLog(): Promise<AuditDto[]> {
    const { data } = await api.get<AuditDto[]>('/registry/audit');
    return data;
  },

  async report(): Promise<ReportDto> {
    const { data } = await api.get<ReportDto>('/registry/report');
    return data;
  },

  async runReminders(): Promise<ApiMessage> {
    const { data } = await api.post<ApiMessage>('/registry/run-reminders');
    return data;
  },

  async resetCases(): Promise<ApiMessage> {
    const { data } = await api.post<ApiMessage>('/registry/reset-cases');
    return data;
  },

  async registerCase(caseId: number): Promise<CaseDto> {
    const { data } = await api.post<CaseDto>(`/registry/cases/${caseId}/register`);
    return data;
  },

  async allocateCase(caseId: number, judgeId: number, reason = ''): Promise<CaseDto> {
    const { data } = await api.post<CaseDto>(`/registry/cases/${caseId}/allocate`, {
      judge_id: judgeId,
      reason,
    });
    return data;
  },

  async issueNotice(caseId: number): Promise<CaseDto> {
    const { data } = await api.post<CaseDto>(`/registry/cases/${caseId}/notice`);
    return data;
  },

  async reissueCode(caseId: number): Promise<CaseDto> {
    const { data } = await api.post<CaseDto>(`/registry/cases/${caseId}/reissue`);
    return data;
  },
};
