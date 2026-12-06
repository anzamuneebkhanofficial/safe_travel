'use client';

import { useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'sonner';
import { BottomNav } from './BottomNav';

export function Providers({ children }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 60 * 1000,
            retry: 1,
          },
        },
      })
  );

  return (
    <QueryClientProvider client={queryClient}>
      <div className="pb-28">{children}</div>
      <BottomNav />
      <Toaster
        theme="dark"
        position="top-center"
        toastOptions={{
          style: {
            background: '#172A45',
            color: '#E6F1FF',
            border: '1px solid rgba(100,255,218,0.2)',
          },
        }}
      />
    </QueryClientProvider>
  );
}
