import { useState } from 'react';
import { AlertTriangle, Ban, CheckCircle2, Clock } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { AccountStatusPill, Button, useToast } from '../../components/ui';
import { AuthLayout } from '../../layouts/AuthLayout';
import { ApiError } from '../../services';
import { getHomeRoute, useAuth } from '../../store/AuthContext';

export function StatusPage() {
  const navigate = useNavigate();
  const { user, logout, refreshUser } = useAuth();
  const { showToast } = useToast();
  const [checking, setChecking] = useState(false);

  const status = user?.status ?? 'pending';

  const config = {
    pending: {
      title: 'Awaiting approval',
      message: 'The court registry is reviewing your request.',
      icon: <Clock className="h-10 w-10 text-ce-amber-text" />,
      bg: 'bg-ce-amber',
    },
    approved: {
      title: 'Account approved',
      message: `Your registry ID: ${user?.registry_id || 'Assigned'}`,
      icon: <CheckCircle2 className="h-10 w-10 text-ce-teal" />,
      bg: 'bg-ce-mint',
    },
    rejected: {
      title: 'Request rejected',
      message: `Reason: ${user?.reject_reason || 'No reason provided'}`,
      icon: <AlertTriangle className="h-10 w-10 text-ce-red" />,
      bg: 'bg-ce-red-bg',
    },
    suspended: {
      title: 'Account suspended',
      message: `Reason: ${user?.reject_reason || 'No reason provided'}. Contact the court registry.`,
      icon: <Ban className="h-10 w-10 text-ce-muted" />,
      bg: 'bg-ce-chip',
    },
  }[status];

  async function handleCheckStatus() {
    if (checking) return;
    setChecking(true);
    try {
      const updated = await refreshUser();
      if (updated?.status === 'approved') {
        showToast('Your account is approved!', 'success');
      } else {
        showToast('Status refreshed.', 'info');
      }
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Unable to check status.', 'error');
    } finally {
      setChecking(false);
    }
  }

  function handleSignOut() {
    logout();
    navigate('/login', { replace: true });
  }

  return (
    <AuthLayout title={config.title} subtitle={user?.email}>
      <div className="flex flex-col items-center text-center space-y-4 py-2">
        <div className={`h-20 w-20 rounded-2xl ${config.bg} flex items-center justify-center`}>
          {config.icon}
        </div>
        <AccountStatusPill status={status} />
        <p className="text-sm text-ce-muted leading-relaxed">{config.message}</p>
      </div>

      <div className="space-y-2.5">
        {status === 'approved' && (
          <Button fullWidth size="lg" onClick={() => navigate(getHomeRoute(user), { replace: true })}>
            Continue to workspace
          </Button>
        )}

        {status === 'rejected' && (
          <Button fullWidth size="lg" onClick={() => navigate('/signup')}>
            Re-apply
          </Button>
        )}

        {status !== 'approved' && (
          <Button
            fullWidth
            variant="outline"
            loading={checking}
            onClick={handleCheckStatus}
          >
            Check status
          </Button>
        )}

        <Button fullWidth variant="ghost" onClick={handleSignOut}>
          Sign out
        </Button>
      </div>
    </AuthLayout>
  );
}
