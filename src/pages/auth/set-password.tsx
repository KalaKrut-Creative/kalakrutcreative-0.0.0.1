
import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useToast } from '@/contexts/ToastContext';
import { useAuth } from '@/contexts/AuthContext';
import { API_BASE_URL } from '@/config';
import { Lock, Eye, EyeOff, Loader2, CheckCircle } from 'lucide-react';

const SetPasswordPage = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { notify } = useToast();
  const { setCurrentUser, setToken } = useAuth();
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [setupToken, setSetupToken] = useState('');
  const [email, setEmail] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    const tokenFromQuery = searchParams.get('token');
    const emailFromQuery = searchParams.get('email');
    if (tokenFromQuery && emailFromQuery) {
      setSetupToken(tokenFromQuery);
      setEmail(emailFromQuery);
    } else {
      notify('Invalid password setup link. Please sign in with your wallet again.', 'error');
      navigate('/', { replace: true });
    }
  }, [searchParams, notify, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (!setupToken || !email) {
      setError('Missing token or email from link. Please use the link from your email again.');
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch(`${API_BASE_URL}/api/auth/set-password`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ token: setupToken, email, password }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to set password.');
      }
      
      if (!data.user || !data.token) {
        throw new Error('Password was updated, but the login response was incomplete. Please sign in again.');
      }

      setCurrentUser(data.user);
      setToken(data.token);
      notify('Password has been successfully updated!', 'success');
      setSuccess(true);
      setTimeout(() => {
        navigate('/dashboard', { replace: true });
      }, 3000);

    } catch (err) {
      const message = err instanceof Error ? err.message : 'An unknown error occurred.';
      setError(message);
      notify(message, 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (success) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen bg-kala-950 text-white p-4">
        <div className="max-w-md w-full text-center bg-kala-900 p-8 rounded-xl shadow-lg">
          <CheckCircle className="w-16 h-16 text-green-500 mx-auto mb-4" />
          <h1 className="text-2xl font-bold mb-2">Password Updated!</h1>
          <p className="text-kala-300">
            Your password is set and you are now signed in. You will be redirected shortly.
          </p>
          <button onClick={() => navigate('/dashboard', { replace: true })} className="mt-6 inline-block bg-kala-secondary text-kala-900 font-bold py-2 px-4 rounded-lg">
              Continue
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex items-center justify-center min-h-screen bg-kala-950 p-4">
      <div className="max-w-md w-full">
        <div className="text-center mb-8">
            <h1 className="text-3xl font-bold text-white">Set Your New Password</h1>
            <p className="text-kala-300">Choose a strong password for your account.</p>
        </div>

        <form onSubmit={handleSubmit} className="bg-kala-900 shadow-xl rounded-2xl p-8 space-y-6">
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-bold text-kala-300 mb-2" htmlFor="password">
                New Password
              </label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-kala-400" />
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full bg-kala-950 border border-kala-700 rounded-lg pl-10 pr-10 py-3 text-white focus:outline-none focus:border-kala-secondary"
                  placeholder="********"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-kala-400 hover:text-white"
                >
                  {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                </button>
              </div>
            </div>
            <div>
              <label className="block text-sm font-bold text-kala-300 mb-2" htmlFor="confirmPassword">
                Confirm New Password
              </label>
              <div className="relative">
                 <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-kala-400" />
                <input
                  id="confirmPassword"
                  type={showConfirmPassword ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full bg-kala-950 border border-kala-700 rounded-lg pl-10 pr-10 py-3 text-white focus:outline-none focus:border-kala-secondary"
                  placeholder="********"
                  required
                />
                 <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-kala-400 hover:text-white"
                >
                  {showConfirmPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                </button>
              </div>
            </div>
          </div>
          
          {error && <p className="text-red-500 text-sm text-center">{error}</p>}

          <div>
            <button
              type="submit"
              disabled={isSubmitting || !password || !confirmPassword}
              className="w-full bg-kala-secondary text-kala-900 font-bold py-3 rounded-lg hover:bg-cyan-400 transition-colors flex items-center justify-center disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isSubmitting ? <Loader2 className="w-6 h-6 animate-spin" /> : 'Set New Password'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default SetPasswordPage;
