import { useState, type FormEvent } from 'react';
import { Eye, EyeOff, Lock, Mail, Phone } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { Banner, Button, Input, useToast } from '../../components/ui';
import { AuthLayout } from '../../layouts/AuthLayout';
import { ApiError, authService } from '../../services';

export function ForgotPasswordPage() {
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (loading) return;

    if (!email.trim()) {
      setError('Enter your email');
      return;
    }
    if (!phone.trim()) {
      setError('Enter your registered phone');
      return;
    }
    if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
      setError('Password needs 8+ characters with letters and a number');
      return;
    }
    if (password !== confirm) {
      setError("Passwords don't match");
      return;
    }

    setLoading(true);
    setError(null);
    try {
      await authService.resetPassword({
        email: email.trim(),
        phone: phone.trim(),
        new_password: password,
      });
      showToast('Password updated. Sign in with your new password.', 'success', 'Password Reset');
      navigate('/login', { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to reset password.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthLayout title="Reset password" subtitle="Verify with your registered email and phone">
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <Input
          label="Email"
          type="email"
          placeholder="name@example.com"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            setError(null);
          }}
          leftIcon={<Mail className="h-4 w-4" />}
          required
        />

        <Input
          label="Registered phone"
          type="tel"
          placeholder="9876543210"
          value={phone}
          onChange={(e) => {
            setPhone(e.target.value);
            setError(null);
          }}
          leftIcon={<Phone className="h-4 w-4" />}
          required
        />

        <Input
          label="New password"
          type={showPassword ? 'text' : 'password'}
          placeholder="8+ chars, letter & number"
          value={password}
          onChange={(e) => {
            setPassword(e.target.value);
            setError(null);
          }}
          leftIcon={<Lock className="h-4 w-4" />}
          rightIcon={
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="text-ce-muted hover:text-ce-navy p-0.5 cursor-pointer"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          }
          required
        />

        <Input
          label="Confirm password"
          type={showPassword ? 'text' : 'password'}
          placeholder="Re-enter new password"
          value={confirm}
          onChange={(e) => {
            setConfirm(e.target.value);
            setError(null);
          }}
          leftIcon={<Lock className="h-4 w-4" />}
          required
        />

        {error && <Banner variant="danger">{error}</Banner>}

        <Button type="submit" fullWidth size="lg" loading={loading}>
          Reset password
        </Button>
      </form>

      <div className="pt-2 border-t border-ce-border text-center text-sm">
        <Link to="/login" className="font-bold text-ce-teal hover:text-ce-navy">
          Back to sign in
        </Link>
      </div>
    </AuthLayout>
  );
}
