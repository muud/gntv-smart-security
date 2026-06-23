'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';

export default function Home() {
  const { user, isAuthenticated, isLoading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (isLoading) return;

    if (!isAuthenticated) {
      router.push('/login');
    } else {
      if (user?.role === 'EMPLOYEE') {
        router.push('/employee/dashboard');
      } else {
        router.push('/admin/dashboard');
      }
    }
  }, [user, isAuthenticated, isLoading, router]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-900">
      <div className="text-center">
        <div className="w-12 h-12 border-4 border-red-500 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
        <h2 className="text-sm font-semibold text-slate-300">Routing to GNTV Workspace...</h2>
      </div>
    </div>
  );
}
