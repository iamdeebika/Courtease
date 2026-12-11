import { useEffect, useState, type FormEvent } from 'react';
import { Bell, KeyRound, LogOut, ShieldAlert, Trash2, User } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { PageHeader } from '../../components/PageHeader';
import {
  AccountStatusPill,
  Banner,
  Button,
  Card,
  CardHeader,
  ConfirmDialog,
  Dialog,
  Input,
  Skeleton,
  useToast,
} from '../../components/ui';
import { ApiError, authService } from '../../services';
import { useAuth } from '../../store/AuthContext';
import type { PushSettingsDto } from '../../types/api';
import { formatTimestamp } from '../../utils/caseHelpers';

export function ProfilePage() {
  const navigate = useNavigate();
  const { user, setUser, logout } = useAuth();
  const { showToast } = useToast();

  const [fullName, setFullName] = useState(user?.full_name ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);
  const [passError, setPassError] = useState<string | null>(null);

  const [prefs, setPrefs] = useState<PushSettingsDto | null>(null);
  const [loadingPrefs, setLoadingPrefs] = useState(true);
  const [savingPrefs, setSavingPrefs] = useState(false);

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [signOutConfirm, setSignOutConfirm] = useState(false);

  useEffect(() => {
    if (user) {
      setFullName(user.full_name);
      setPhone(user.phone);
    }
  }, [user]);

  useEffect(() => {
    let cancelled = false;
    authService
      .getPushSettings()
      .then((res) => {
        if (!cancelled) setPrefs(res);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoadingPrefs(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (!user) return null;

  async function handleSaveProfile(e: FormEvent) {
    e.preventDefault();
    if (fullName.trim().length < 2) {
      showToast('Enter your full name.', 'error');
      return;
    }
    if (phone.replace(/\D/g, '').length < 10) {
      showToast('Enter a valid phone number.', 'error');
      return;
    }
    setSavingProfile(true);
    try {
      const updated = await authService.updateMe({
        full_name: fullName.trim(),
        phone: phone.trim(),
      });
      setUser(updated);
      showToast('Profile updated.', 'success');
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Unable to update profile.', 'error');
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleChangePassword(e: FormEvent) {
    e.preventDefault();
    setPassError(null);
    if (!currentPassword) {
      setPassError('Enter your current password');
      return;
    }
    if (newPassword.length < 8 || !/[A-Za-z]/.test(newPassword) || !/\d/.test(newPassword)) {
      setPassError('New password needs 8+ characters with letters and a number');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPassError("Passwords don't match");
      return;
    }
    setSavingPassword(true);
    try {
      await authService.changePassword({
        current_password: currentPassword,
        new_password: newPassword,
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      showToast('Password updated.', 'success');
    } catch (err) {
      setPassError(err instanceof ApiError ? err.message : 'Unable to update password.');
    } finally {
      setSavingPassword(false);
    }
  }

  async function togglePref(nextEnabled: boolean, nextMuted: string[]) {
    setSavingPrefs(true);
    try {
      const updated = await authService.savePushSettings(nextEnabled, nextMuted);
      setPrefs(updated);
      showToast('Notification preferences saved.', 'success');
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Unable to save preferences.', 'error');
    } finally {
      setSavingPrefs(false);
    }
  }

  async function handleDeleteAccount(e: FormEvent) {
    e.preventDefault();
    if (!deletePassword) {
      showToast('Enter your password to confirm.', 'error');
      return;
    }
    setDeleting(true);
    try {
      await authService.deleteAccount(deletePassword);
      logout();
      showToast('Your account was deleted.', 'info');
      navigate('/login', { replace: true });
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Unable to delete account.', 'error');
    } finally {
      setDeleting(false);
    }
  }

  const mutedKeys = prefs ? prefs.options.filter((o) => !o.enabled).map((o) => o.key) : [];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Account"
        title="Profile & Settings"
        subtitle="Manage your personal information, password, and notification preferences."
        actions={
          <Button
            variant="outline"
            leftIcon={<LogOut className="h-4 w-4" />}
            onClick={() => setSignOutConfirm(true)}
          >
            Sign out
          </Button>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 space-y-6">
          <Card>
            <CardHeader title="Account Identity" subtitle="Verified court record details" />
            <div className="flex items-center gap-4 pb-4 border-b border-ce-border">
              <div className="h-14 w-14 rounded-2xl bg-ce-navy text-ce-gold flex items-center justify-center shrink-0">
                <User className="h-7 w-7" />
              </div>
              <div className="min-w-0">
                <p className="text-lg font-bold text-ce-navy truncate">{user.full_name}</p>
                <div className="flex items-center gap-2 mt-1">
                  <span className="text-xs font-semibold uppercase tracking-wider text-ce-teal">
                    {user.role}
                  </span>
                  <AccountStatusPill status={user.status} />
                </div>
              </div>
            </div>

            <dl className="mt-4 space-y-2.5 text-sm">
              <div className="flex justify-between gap-4">
                <dt className="text-ce-muted">Email</dt>
                <dd className="font-medium text-ce-navy text-right">{user.email}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-ce-muted">Registry ID</dt>
                <dd className="font-semibold text-ce-navy text-right">{user.registry_id || '-'}</dd>
              </div>
              {user.role !== 'registry' && (
                <>
                  <div className="flex justify-between gap-4">
                    <dt className="text-ce-muted">
                      {user.role === 'lawyer' ? 'Bar Enrolment' : 'Employee ID'}
                    </dt>
                    <dd className="font-medium text-ce-navy text-right">{user.reg_no || '-'}</dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-ce-muted">
                      {user.role === 'lawyer' ? 'Bar Council' : 'Court'}
                    </dt>
                    <dd className="font-medium text-ce-navy text-right">
                      {user.court || user.council || '-'}
                    </dd>
                  </div>
                </>
              )}
              {user.courtroom && (
                <div className="flex justify-between gap-4">
                  <dt className="text-ce-muted">Courtroom</dt>
                  <dd className="font-medium text-ce-navy text-right">{user.courtroom}</dd>
                </div>
              )}
              <div className="flex justify-between gap-4">
                <dt className="text-ce-muted">Member Since</dt>
                <dd className="text-ce-muted text-right">{formatTimestamp(user.created_at)}</dd>
              </div>
            </dl>
          </Card>

          <Card>
            <CardHeader
              title="Notification Preferences"
              subtitle="Control which case & account alerts you receive"
            />
            {loadingPrefs ? (
              <div className="space-y-2.5">
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
              </div>
            ) : !prefs ? (
              <p className="text-sm text-ce-muted">Preferences unavailable.</p>
            ) : (
              <div className="space-y-3">
                <label className="flex items-center justify-between gap-3 rounded-xl border border-ce-border bg-ce-surface-subtle p-3 cursor-pointer">
                  <div className="flex items-center gap-2.5">
                    <Bell className="h-4 w-4 text-ce-teal" />
                    <span className="text-sm font-semibold text-ce-navy">Enable notifications</span>
                  </div>
                  <input
                    type="checkbox"
                    checked={prefs.enabled}
                    disabled={savingPrefs}
                    onChange={(e) => togglePref(e.target.checked, mutedKeys)}
                    className="h-4 w-4 accent-ce-teal cursor-pointer"
                  />
                </label>

                {prefs.options.map((opt) => (
                  <label
                    key={opt.key}
                    className="flex items-start justify-between gap-3 rounded-xl border border-ce-border px-3 py-2.5 cursor-pointer"
                  >
                    <div>
                      <p className="text-sm font-medium text-ce-navy">{opt.label}</p>
                      <p className="text-xs text-ce-muted">{opt.detail}</p>
                    </div>
                    <input
                      type="checkbox"
                      checked={opt.enabled}
                      disabled={!prefs.enabled || savingPrefs}
                      onChange={(e) => {
                        const nextMuted = e.target.checked
                          ? mutedKeys.filter((k) => k !== opt.key)
                          : [...mutedKeys, opt.key];
                        togglePref(prefs.enabled, nextMuted);
                      }}
                      className="h-4 w-4 mt-0.5 accent-ce-teal cursor-pointer"
                    />
                  </label>
                ))}
              </div>
            )}
          </Card>
        </div>

        <div className="lg:col-span-7 space-y-6">
          <Card>
            <CardHeader title="Edit Profile" subtitle="Update your display name and contact phone" />
            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="Full name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                />
                <Input
                  label="Phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  required
                />
              </div>
              <div className="flex justify-end">
                <Button type="submit" loading={savingProfile}>
                  Save changes
                </Button>
              </div>
            </form>
          </Card>

          <Card>
            <CardHeader
              title="Change Password"
              subtitle="Use 8+ characters with letters and at least one number"
            />
            <form onSubmit={handleChangePassword} className="space-y-4">
              <Input
                label="Current password"
                type="password"
                value={currentPassword}
                onChange={(e) => {
                  setCurrentPassword(e.target.value);
                  setPassError(null);
                }}
                leftIcon={<KeyRound className="h-4 w-4" />}
                required
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="New password"
                  type="password"
                  value={newPassword}
                  onChange={(e) => {
                    setNewPassword(e.target.value);
                    setPassError(null);
                  }}
                  required
                />
                <Input
                  label="Confirm new password"
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => {
                    setConfirmPassword(e.target.value);
                    setPassError(null);
                  }}
                  required
                />
              </div>
              {passError && <Banner variant="danger">{passError}</Banner>}
              <div className="flex justify-end">
                <Button type="submit" variant="secondary" loading={savingPassword}>
                  Update password
                </Button>
              </div>
            </form>
          </Card>

          {user.role !== 'registry' && (
            <Card>
              <CardHeader
                title="Delete Account"
                subtitle="Permanently anonymize your profile and personal records"
              />
              <Banner
                variant="warning"
                action={
                  <Button
                    size="sm"
                    variant="danger"
                    leftIcon={<Trash2 className="h-4 w-4" />}
                    onClick={() => setDeleteOpen(true)}
                  >
                    Delete account
                  </Button>
                }
              >
                All open cases you lead or preside over must be closed (or drafts deleted) before deleting your account.
              </Banner>
            </Card>
          )}
        </div>
      </div>

      <Dialog
        open={deleteOpen}
        onClose={() => {
          setDeleteOpen(false);
          setDeletePassword('');
        }}
        title="Delete your account?"
        subtitle="This action cannot be undone. Enter your password to confirm."
        size="sm"
      >
        <form onSubmit={handleDeleteAccount} className="space-y-4">
          <div className="flex items-start gap-2.5 rounded-xl bg-ce-red-bg p-3 text-xs text-ce-red">
            <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
            <span>Your personal details, private notes, and saved precedents will be removed.</span>
          </div>
          <Input
            label="Password"
            type="password"
            value={deletePassword}
            onChange={(e) => setDeletePassword(e.target.value)}
            required
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setDeleteOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="danger" loading={deleting}>
              Delete permanently
            </Button>
          </div>
        </form>
      </Dialog>

      <ConfirmDialog
        open={signOutConfirm}
        onClose={() => setSignOutConfirm(false)}
        onConfirm={() => {
          logout();
          navigate('/login', { replace: true });
        }}
        title="Sign out?"
        message="You will need to sign in again to access your CourtEase workspace."
        confirmLabel="Sign out"
      />
    </div>
  );
}
