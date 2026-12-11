import type { ApiMessage } from '../types';
import type { NotifDto, UpcomingDto } from '../types/api';
import { api } from './api';

export const notificationsService = {
  async list(): Promise<NotifDto[]> {
    const { data } = await api.get<NotifDto[]>('/notifications');
    return data;
  },

  async readAll(): Promise<ApiMessage> {
    const { data } = await api.post<ApiMessage>('/notifications/read-all');
    return data;
  },

  async readOne(id: number): Promise<ApiMessage> {
    const { data } = await api.post<ApiMessage>(`/notifications/${id}/read`);
    return data;
  },

  async upcoming(): Promise<UpcomingDto> {
    const { data } = await api.get<UpcomingDto>('/upcoming');
    return data;
  },
};
