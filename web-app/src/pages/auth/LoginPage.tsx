import { useState, type FormEvent } from 'react';
import { Eye, EyeOff, Lock, Mail } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { Banner, Button, Input } from '../../components/ui';
import { AuthLayout } from '../../layouts/AuthLayout';
import { ApiError } from '../../services';
import { getHomeRoute, useAuth } from '../../store/AuthContext';

export function LoginPage() {
  const navigate = useNavigate();
  const { login } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (loading) return;

    const trimmedEmail = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError('Enter a valid email');
      return;
    }
    if (!password) {
      setError('Enter your password');
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const user = await login({ email: trimmedEmail, password });
      navigate(getHomeRoute(user), { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to sign in. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthLayout title="Welcome back" subtitle="Sign in to continue to CourtEase">
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <Input
          label="Email"
          type="email"
          autoComplete="email"
          placeholder="advocate@example.com"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            setError(null);
          }}
          leftIcon={<Mail className="h-4 w-4" />}
          required
        />

        <Input
          label="Password"
          type={showPassword ? 'text' : 'password'}
          autoComplete="current-password"
          placeholder="Enter your password"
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

        <div className="flex justify-end">
          <Link
            to="/forgot-password"
            className="text-sm font-semibold text-ce-teal hover:text-ce-navy transition-colors"
          >
            Forgot password?
          </Link>
        </div>

        {error && <Banner variant="danger">{error}</Banner>}

        <Button type="submit" fullWidth size="lg" loading={loading}>
          Sign in
        </Button>
      </form>

      <div className="pt-2 border-t border-ce-border text-center space-y-2 text-sm">
        <p className="text-ce-muted">
          New here?{' '}
          <Link to="/signup" className="font-bold text-ce-teal hover:text-ce-navy">
            Create account
          </Link>
        </p>
        <p>
          <a
            href="https://iamdeebika.github.io/courtease-privacy/"
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs text-ce-muted hover:text-ce-navy underline underline-offset-2"
          >
            Privacy policy
          </a>
        </p>
      </div>
    </AuthLayout>
  );
}
