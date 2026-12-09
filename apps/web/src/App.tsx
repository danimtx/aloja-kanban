import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider, useAuth } from '@/hooks/useAuth';
import { Spinner } from '@/components/atoms/Spinner';
import { AuthPage } from '@/components/pages/AuthPage';
import { WorkspacePage } from '@/components/pages/WorkspacePage';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 15_000,
      refetchOnWindowFocus: false,
    },
  },
});

function AppShell() {
  const { user, profile, loading } = useAuth();

  if (loading || (user && !profile)) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-[#0d0d0f]">
        <Spinner className="h-7 w-7" />
      </div>
    );
  }

  return user ? <WorkspacePage /> : <AuthPage />;
}

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <AppShell />
      </AuthProvider>
    </QueryClientProvider>
  );
}
