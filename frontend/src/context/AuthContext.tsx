import { createContext, useContext, useState, useEffect } from 'react';
import type { ReactNode } from 'react';
interface AuthContextType {
  token: string | null;
  login: (token: string) => void;
  logout: () => void;
  isAuthenticated: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(() => {
    return localStorage.getItem('bookshelf_token');
  });

  useEffect(() => {
    if (token) {
      localStorage.setItem('bookshelf_token', token);
    } else {
      localStorage.removeItem('bookshelf_token');
    }
  }, [token]);

  const login = (newToken: string) => setToken(newToken);
  
  const logout = () => {
    setToken(null);
    window.location.href = '/login'; // Force reload to clear cache
  };

  return (
    <AuthContext.Provider value={{ token, login, logout, isAuthenticated: !!token }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
