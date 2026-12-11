import type { ApiMessage } from '../types';
import type {
  LoginPayload,
  PasswordChangePayload,
  ProfilePayload,
  PushSettingsDto,
  ResetPasswordPayload,
  SignupPayload,
  TokenDto,
  UserDto,
} from '../types/api';
import { api } from './api';

export const authService = {
  async health(): Promise<{ status: string }> {
    const { data } = await api.get<{ status: string }>('/health');
    return data;
  },

  async signup(payload: SignupPayload): Promise<UserDto> {
    const { data } = await api.post<UserDto>('/auth/signup', payload);
    return data;
  },

  async login(payload: LoginPayload): Promise<TokenDto> {
    const { data } = await api.post<TokenDto>('/auth/login', payload);
    return data;
  },

  async resetPassword(payload: ResetPasswordPayload): Promise<ApiMessage> {
    const { data } = await api.post<ApiMessage>('/auth/reset-password', payload);
    return data;
  },

  async deleteAccount(password: string): Promise<ApiMessage> {
    const { data } = await api.post<ApiMessage>('/auth/delete-account', { password });
    return data;
  },

  async me(): Promise<UserDto> {
    const { data } = await api.get<UserDto>('/users/me');
    return data;
  },

  async updateMe(payload: ProfilePayload): Promise<UserDto> {
    const { data } = await api.put<UserDto>('/users/me', payload);
    return data;
  },

  async changePassword(payload: PasswordChangePayload): Promise<ApiMessage> {
    const { data } = await api.post<ApiMessage>('/users/me/password', payload);
    return data;
  },

  async syncUsers(): Promise<UserDto[]> {
    const { data } = await api.get<UserDto[]>('/sync/users');
    return data;
  },

  async getPushSettings(): Promise<PushSettingsDto> {
    const { data } = await api.get<PushSettingsDto>('/push/settings');
    return data;
  },

  async savePushSettings(enabled: boolean, muted: string[]): Promise<PushSettingsDto> {
    const { data } = await api.put<PushSettingsDto>('/push/settings', { enabled, muted });
    return data;
  },
};
