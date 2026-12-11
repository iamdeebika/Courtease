import { useState, type FormEvent } from 'react';
import {
  BadgeInfo,
  Eye,
  EyeOff,
  Gavel,
  Lock,
  Mail,
  MapPin,
  Phone,
  Scale,
  User,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { Banner, Button, Input, Select, useToast } from '../../components/ui';
import { AuthLayout } from '../../layouts/AuthLayout';
import { ApiError, authService } from '../../services';
import { cn } from '../../utils/cn';
import { COURTS } from '../../utils/constants';

type SignupRole = 'lawyer' | 'judge';

export function SignupPage() {
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [role, setRole] = useState<SignupRole>('lawyer');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [regNo, setRegNo] = useState('');
  const [council, setCouncil] = useState('');
  const [court, setCourt] = useState(COURTS[0]);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function validate(): string | null {
    if (fullName.trim().length < 2) return 'Enter your full name';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return 'Enter a valid email';
    if (phone.replace(/\D/g, '').length < 10) return 'Enter a valid phone number';
    if (regNo.trim().length < 4) {
      return role === 'lawyer' ? 'Enter your bar enrolment number' : 'Enter your employee ID';
    }
    if (role === 'lawyer' && council.trim().length < 3) {
      return 'Enter your state bar council';
    }
    if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
      return 'Password needs 8+ characters with letters and a number';
    }
    if (password !== confirm) return "Passwords don't match";
    return null;
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (loading) return;

    const problem = validate();
    if (problem) {
      setError(problem);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      await authService.signup({
        full_name: fullName.trim(),
        email: email.trim(),
        phone: phone.trim(),
        role,
        reg_no: regNo.trim(),
        council: role === 'lawyer' ? council.trim() : court,
        password,
      });
      showToast('Request sent to the court registry.', 'success', 'Account Requested');
      navigate('/login', { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to submit request.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthLayout title="Create account" subtitle="The court registry reviews and approves new accounts">
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div className="space-y-1.5">
          <span className="block text-sm font-semibold text-ce-navy">I am a</span>
          <div className="grid grid-cols-2 gap-2.5">
            {[
              { id: 'lawyer' as const, label: 'Advocate', icon: <Scale className="h-4 w-4" /> },
              { id: 'judge' as const, label: 'Judge', icon: <Gavel className="h-4 w-4" /> },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setRole(item.id);
                  setError(null);
                }}
                className={cn(
                  'h-10 rounded-xl border px-3 text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer',
                  role === item.id
                    ? 'bg-ce-mint border-ce-teal text-ce-teal'
                    : 'bg-ce-surface-subtle border-ce-border text-ce-muted hover:text-ce-navy',
                )}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            ))}
          </div>
        </div>

        <Input
          label="Full name"
          placeholder="Enter your full name"
          value={fullName}
          onChange={(e) => {
            setFullName(e.target.value);
            setError(null);
          }}
          leftIcon={<User className="h-4 w-4" />}
          required
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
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
            label="Phone"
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
        </div>

        <Input
          label={role === 'lawyer' ? 'Bar enrolment number' : 'Employee ID'}
          placeholder={role === 'lawyer' ? 'TN/1234/2020' : 'JDG-EMP-042'}
          value={regNo}
          onChange={(e) => {
            setRegNo(e.target.value);
            setError(null);
          }}
          leftIcon={<BadgeInfo className="h-4 w-4" />}
          required
        />

        {role === 'lawyer' ? (
          <Input
            label="State bar council"
            placeholder="Bar Council of Tamil Nadu"
            value={council}
            onChange={(e) => {
              setCouncil(e.target.value);
              setError(null);
            }}
            leftIcon={<MapPin className="h-4 w-4" />}
            required
          />
        ) : (
          <Select
            label="Court of posting"
            value={court}
            onChange={(e) => setCourt(e.target.value)}
            options={COURTS.map((c) => ({ label: c, value: c }))}
          />
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <Input
            label="Password"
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
            placeholder="Re-enter password"
            value={confirm}
            onChange={(e) => {
              setConfirm(e.target.value);
              setError(null);
            }}
            leftIcon={<Lock className="h-4 w-4" />}
            required
          />
        </div>

        {error && <Banner variant="danger">{error}</Banner>}

        <Button type="submit" fullWidth size="lg" loading={loading}>
          Request account
        </Button>
      </form>

      <div className="pt-2 border-t border-ce-border text-center text-sm text-ce-muted">
        Already have an account?{' '}
        <Link to="/login" className="font-bold text-ce-teal hover:text-ce-navy">
          Sign in
        </Link>
      </div>
    </AuthLayout>
  );
}
