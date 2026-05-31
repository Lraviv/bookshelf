import { createFileRoute, useNavigate, Link } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { useVerifyEmail } from '../api/hooks';
import { BookOpen, CheckCircle, XCircle, Loader2 } from 'lucide-react';

const VerifyEmailPage = () => {
  const search = Route.useSearch() as { token?: string };
  const token = search.token;
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading');
  const verifyMutation = useVerifyEmail();
  const navigate = useNavigate();

  useEffect(() => {
    if (!token) {
      setStatus('error');
      return;
    }

    verifyMutation.mutateAsync(token)
      .then(() => setStatus('success'))
      .catch(() => setStatus('error'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  return (
    <div style={{ display: 'flex', height: '100vh', alignItems: 'center', justifyContent: 'center', background: 'var(--bg)' }}>
      <div style={{ background: 'var(--bg-2)', padding: '3rem', borderRadius: 'var(--radius)', boxShadow: 'var(--shadow)', width: '100%', maxWidth: '450px', textAlign: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '2rem', justifyContent: 'center' }}>
          <BookOpen size={24} color="var(--accent)" />
          <h1 style={{ fontSize: '1.5rem', margin: 0 }}>Bookshelf</h1>
        </div>

        {status === 'loading' && (
          <div>
            <Loader2 size={48} color="var(--accent)" style={{ margin: '0 auto', animation: 'spin 1s linear infinite' }} />
            <h2 style={{ marginTop: '1.5rem' }}>Verifying your email...</h2>
            <p style={{ color: 'var(--text-2)' }}>Please wait a moment.</p>
          </div>
        )}

        {status === 'success' && (
          <div>
            <CheckCircle size={56} color="#22c55e" style={{ margin: '0 auto' }} />
            <h2 style={{ marginTop: '1.5rem' }}>Email Verified!</h2>
            <p style={{ color: 'var(--text-2)', marginBottom: '2rem' }}>
              Your account has been successfully verified. You can now log in and access your library.
            </p>
            <button className="btn-primary" onClick={() => navigate({ to: '/login' })} style={{ width: '100%' }}>
              Go to Login
            </button>
          </div>
        )}

        {status === 'error' && (
          <div>
            <XCircle size={56} color="#ef4444" style={{ margin: '0 auto' }} />
            <h2 style={{ marginTop: '1.5rem' }}>Verification Failed</h2>
            <p style={{ color: 'var(--text-2)', marginBottom: '2rem' }}>
              The verification link is invalid or has expired. Please check your link or try registering again.
            </p>
            <Link to="/register" className="btn-ghost" style={{ display: 'block', width: '100%', textDecoration: 'none' }}>
              Back to Registration
            </Link>
          </div>
        )}
      </div>
    </div>
  );
};

export const Route = createFileRoute('/verify-email')({
  component: VerifyEmailPage,
});
