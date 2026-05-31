import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { useLogin } from '../api/hooks';
import { useAuth } from '../context/AuthContext';
import { BookOpen, Loader2 } from 'lucide-react';
import styles from '../components/BookFormModal.module.css';

const LoginPage = () => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const loginMutation = useLogin();
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const data = new URLSearchParams();
    data.append('username', username);
    data.append('password', password);
    
    try {
      const res = await loginMutation.mutateAsync(data);
      login(res.access_token);
      navigate({ to: '/' });
    } catch (e) {
      // error handled by hook
    }
  };

  return (
    <div style={{ display: 'flex', height: '100vh', alignItems: 'center', justifyContent: 'center', background: 'var(--bg)' }}>
      <div style={{ background: 'var(--bg-2)', padding: '2rem', borderRadius: 'var(--radius)', boxShadow: 'var(--shadow)', width: '100%', maxWidth: '400px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1.5rem', justifyContent: 'center' }}>
          <BookOpen size={24} color="var(--accent)" />
          <h1 style={{ fontSize: '1.5rem', margin: 0 }}>Bookshelf Login</h1>
        </div>
        
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div>
            <label style={{ display: 'block', fontSize: '0.9rem', marginBottom: '0.3rem', color: 'var(--text-2)' }}>Username</label>
            <input 
              value={username} 
              onChange={e => setUsername(e.target.value)} 
              required 
              style={{ width: '100%' }}
            />
          </div>
          <div>
            <label style={{ display: 'block', fontSize: '0.9rem', marginBottom: '0.3rem', color: 'var(--text-2)' }}>Password</label>
            <input 
              type="password" 
              value={password} 
              onChange={e => setPassword(e.target.value)} 
              required 
              style={{ width: '100%' }}
            />
          </div>
          
          <button type="submit" className="btn-primary" disabled={loginMutation.isPending} style={{ marginTop: '0.5rem', display: 'flex', justifyContent: 'center' }}>
            {loginMutation.isPending ? <Loader2 size={18} className={styles.spinner} /> : 'Login'}
          </button>
        </form>
        
        <p style={{ textAlign: 'center', marginTop: '1.5rem', fontSize: '0.9rem', color: 'var(--text-2)' }}>
          Don't have an account? <a href="/register" onClick={(e) => { e.preventDefault(); navigate({ to: '/register' }); }} style={{ color: 'var(--accent)', textDecoration: 'none' }}>Register</a>
        </p>
      </div>
    </div>
  );
};

export const Route = createFileRoute('/login')({
  component: LoginPage,
});
