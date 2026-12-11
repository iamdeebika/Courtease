import { useCallback, useEffect, useState } from 'react';
import { ApiError, authService, casesService, teamService } from '../services';
import { useAuth } from '../store/AuthContext';
import type { CaseDto, DocDto, NoteDto, OrderDto, TeamSyncDto, UserDto } from '../types/api';

export interface WorkspaceData {
  users: UserDto[];
  cases: CaseDto[];
  docs: DocDto[];
  orders: OrderDto[];
  notes: NoteDto[];
  team: TeamSyncDto;
}

const EMPTY_TEAM: TeamSyncDto = {
  invites: [],
  messages: [],
  notes: [],
  tasks: [],
};

export function useWorkspaceSync() {
  const { user } = useAuth();
  const [data, setData] = useState<WorkspaceData>({
    users: [],
    cases: [],
    docs: [],
    orders: [],
    notes: [],
    team: EMPTY_TEAM,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    if (!user) return;
    try {
      const [users, casesRes, teamRes] = await Promise.all([
        authService.syncUsers(),
        casesService.sync(),
        user.role === 'lawyer' ? teamService.sync() : Promise.resolve(EMPTY_TEAM),
      ]);
      setData({
        users,
        cases: casesRes.cases,
        docs: casesRes.docs,
        orders: casesRes.orders,
        notes: casesRes.notes,
        team: teamRes,
      });
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to sync workspace data.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    reload();
  }, [reload]);

  return { data, loading, error, reload };
}
