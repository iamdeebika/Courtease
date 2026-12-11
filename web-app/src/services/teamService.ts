import type { InviteDto, TaskDto, TeamSyncDto, TextDto } from '../types/api';
import { api } from './api';

export const teamService = {
  async sync(): Promise<TeamSyncDto> {
    const { data } = await api.get<TeamSyncDto>('/sync/team');
    return data;
  },

  async invite(caseId: number, email: string): Promise<InviteDto> {
    const { data } = await api.post<InviteDto>(`/cases/${caseId}/invites`, { email });
    return data;
  },

  async respondInvite(inviteId: number, accept: boolean): Promise<InviteDto> {
    const { data } = await api.post<InviteDto>(`/invites/${inviteId}/respond`, { accept });
    return data;
  },

  async sendMessage(caseId: number, text: string): Promise<TextDto> {
    const { data } = await api.post<TextDto>(`/cases/${caseId}/messages`, { text });
    return data;
  },

  async addNote(caseId: number, text: string): Promise<TextDto> {
    const { data } = await api.post<TextDto>(`/cases/${caseId}/notes`, { text });
    return data;
  },

  async addTask(caseId: number, assigneeId: number, title: string, due: string): Promise<TaskDto> {
    const { data } = await api.post<TaskDto>(`/cases/${caseId}/tasks`, {
      assignee_id: assigneeId,
      title,
      due,
    });
    return data;
  },

  async toggleTask(taskId: number): Promise<TaskDto> {
    const { data } = await api.post<TaskDto>(`/tasks/${taskId}/toggle`);
    return data;
  },
};
