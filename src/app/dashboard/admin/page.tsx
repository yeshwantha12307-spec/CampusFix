// ==============================================================================
// LEGACY ADMIN ROUTE REDIRECT -> /admin (Clean 2-Portal Consolidation)
// ==============================================================================

'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { isAdminRole } from '@/lib/auth';

export default function LegacyAdminRedirectPage() {
  const router = useRouter();

  useEffect(() => {
    const check = async () => {
      try {
        const res = await fetch('/api/auth/me', { cache: 'no-store' });
        if (!res.ok) {
          router.replace('/login?redirect=/admin');
          return;
        }
        const data = await res.json();
        router.replace(isAdminRole(data?.user?.role) ? '/admin' : '/dashboard');
      } catch {
        router.replace('/login');
      }
    };
    check();
  }, [router]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC] text-xs text-slate-500">
      Redirecting to CampusFix Admin Portal...
    </div>
  );
}
