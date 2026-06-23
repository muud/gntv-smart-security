'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';

export interface User {
  userId: string;
  employeeId: string;
  fullName: string;
  email: string;
  role: 'SUPER_ADMIN' | 'HR_MANAGER' | 'SECURITY_OFFICER' | 'EMPLOYEE';
  department?: string;
  status?: string;
}

interface AuthContextType {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const router = useRouter();

  const getApiUrl = () => {
    if (process.env.NEXT_PUBLIC_API_URL && !process.env.NEXT_PUBLIC_API_URL.includes('localhost')) {
      return process.env.NEXT_PUBLIC_API_URL;
    }
    if (typeof window !== 'undefined') {
      return `http://${window.location.hostname}:5001/api`;
    }
    return 'http://localhost:5001/api';
  };
  const API_URL = getApiUrl();

  useEffect(() => {
    const storedToken = localStorage.getItem('gntv_auth_token');
    if (storedToken) {
      setToken(storedToken);
      fetchVerifyUser(storedToken);
    } else {
      setIsLoading(false);
    }
  }, []);

  const fetchVerifyUser = async (authToken: string) => {
    try {
      const res = await fetch(`${API_URL}/auth/verify`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${authToken}`
        }
      });
      if (res.ok) {
        const data = await res.json();
        setUser(data.user);
      } else {
        logout();
      }
    } catch (err) {
      console.error('Fetch verify error:', err);
      logout();
    } finally {
      setIsLoading(false);
    }
  };

  const login = async (email: string, password: string) => {
    setIsLoading(true);
    try {
      const res = await fetch(`${API_URL}/auth/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ email, password })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Login failed');
      }

      localStorage.setItem('gntv_auth_token', data.token);
      setToken(data.token);
      setUser(data.user);

      // Redirect depending on user role
      if (data.user.role === 'EMPLOYEE') {
        router.push('/employee/dashboard');
      } else {
        router.push('/admin/dashboard');
      }
    } catch (err) {
      setIsLoading(false);
      throw err;
    }
  };

  const logout = () => {
    localStorage.removeItem('gntv_auth_token');
    setToken(null);
    setUser(null);
    setIsLoading(false);
    router.push('/login');
  };

  const refreshUser = async () => {
    if (token) {
      await fetchVerifyUser(token);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated: !!user,
        isLoading,
        login,
        logout,
        refreshUser
      }}
    >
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
