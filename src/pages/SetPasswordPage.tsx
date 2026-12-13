import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import { useLogger } from '@/contexts/LogContext';
import { API_BASE_URL } from '@/config';
import { LogLevel, LogCategory } from '@/types/logs';
import { Loader2, CheckCircle, AlertTriangle } from 'lucide-react';

const SetPasswordPage: React.FC = () => {
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [success, setSuccess] = useState<string | null>(null);
    
    const navigate = useNavigate();
    const location = useLocation();
    const { setCurrentUser, setToken } = useAuth();
    const { notify } = useToast();
    const { addLog } = useLogger();

    const setupToken = location.state?.setupToken;
    const urlParams = new URLSearchParams(location.search);
    const resetToken = urlParams.get('token');
    const email = urlParams.get('email');

    const isResetMode = !!(resetToken && email);

    useEffect(() => {
        if (!setupToken && !isResetMode) {
            addLog('Navigated to SetPasswordPage without a valid token.', LogLevel.WARN, LogCategory.AUTH);
            notify('Invalid session for setting password. Please log in or use a valid link.', 'error');
            navigate('/');
        }
    }, [setupToken, isResetMode, navigate, notify, addLog]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (password !== confirmPassword) {
            setError('Passwords do not match.');
            return;
        }
        if (password.length < 8) {
            setError('Password must be at least 8 characters long.');
            return;
        }

        setIsLoading(true);
        setError(null);
        setSuccess(null);

        const endpoint = isResetMode ? '/api/auth/reset-password' : '/api/auth/complete-password-setup';
        const payload = isResetMode 
            ? { email, token: resetToken, password }
            : { setupToken, password };

        try {
            const response = await fetch(`${API_BASE_URL}${endpoint}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || data.message || 'Failed to update password.');
            }

            const successMessage = isResetMode ? 'Password reset successfully!' : 'Password set successfully!';
            setSuccess(`${successMessage} You are now being logged in.`);
            notify(successMessage, 'success');

            if (data.user && data.token) {
                addLog('Password set/reset successful, logging in user.', LogLevel.SUCCESS, LogCategory.AUTH, { userId: data.user.id });
                setCurrentUser(data.user);
                setToken(data.token);
                localStorage.setItem('kk_currentUser', JSON.stringify(data.user));
                setTimeout(() => navigate('/dashboard', { replace: true }), 2000);
            } else {
                throw new Error('Login failed after password update.');
            }

        } catch (err: unknown) {
            const message = err instanceof Error ? err.message : 'An unknown error occurred.';
            setError(message);
            addLog('Password set/reset failed', LogLevel.ERROR, LogCategory.AUTH, { error: message });
            notify(message, 'error');
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="min-h-screen bg-kala-900 flex items-center justify-center p-4">
            <div className="w-full max-w-md bg-kala-800 p-8 rounded-xl border border-kala-700">
                <h1 className="text-3xl font-bold text-white text-center mb-6">
                    {isResetMode ? 'Reset Your Password' : 'Set Your Password'}
                </h1>
                
                {error && (
                    <div className="bg-red-900/20 border border-red-500/30 p-4 rounded-lg mb-6 flex items-center gap-3">
                        <AlertTriangle className="w-5 h-5 text-red-500" />
                        <p className="text-red-200 text-sm">{error}</p>
                    </div>
                )}

                {success ? (
                    <div className="bg-green-900/20 border border-green-500/30 p-4 rounded-lg mb-6 flex items-center gap-3">
                        <CheckCircle className="w-5 h-5 text-green-500" />
                        <div>
                            <p className="text-green-200 font-bold">{success}</p>
                            <p className="text-green-300 text-sm">Redirecting you to the dashboard...</p>
                        </div>
                    </div>
                ) : (
                    <form onSubmit={handleSubmit} className="space-y-6">
                        <div>
                            <label className="block text-sm font-medium text-kala-400 mb-2" htmlFor="password">
                                New Password
                            </label>
                            <input
                                id="password"
                                type="password"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                required
                                className="w-full bg-kala-900 border border-kala-600 rounded-lg p-3 text-white text-sm outline-none focus:border-kala-secondary focus:ring-1 focus:ring-kala-secondary"
                                placeholder="Enter a password (min. 8 characters)"
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-kala-400 mb-2" htmlFor="confirmPassword">
                                Confirm New Password
                            </label>
                            <input
                                id="confirmPassword"
                                type="password"
                                value={confirmPassword}
                                onChange={(e) => setConfirmPassword(e.target.value)}
                                required
                                className="w-full bg-kala-900 border border-kala-600 rounded-lg p-3 text-white text-sm outline-none focus:border-kala-secondary focus:ring-1 focus:ring-kala-secondary"
                                placeholder="Re-enter your password"
                            />
                        </div>
                        <button
                            type="submit"
                            disabled={isLoading || !password || password !== confirmPassword}
                            className="w-full px-8 py-3 bg-kala-secondary hover:bg-cyan-400 text-kala-900 font-bold rounded-xl transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                        >
                            {isLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : (isResetMode ? 'Reset Password' : 'Set Password and Log In')}
                        </button>
                    </form>
                )}
            </div>
        </div>
    );
};

export default SetPasswordPage;
