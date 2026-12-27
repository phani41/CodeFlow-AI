import { useEffect } from 'react';
import { useAuth, useUser } from '@clerk/react';
import { registerClerkTokenGetter } from './api';
import { Toast } from './components/ui/Toast';
import { FloatingDevBackground } from './components/background/FloatingDevBackground';
import { AppRoutes } from './routes/AppRoutes';
import { useAppStore } from './store/useAppStore';

function ClerkProfileSync() {
  const { isLoaded, isSignedIn, getToken } = useAuth();
  const { user } = useUser();
  const updateProfile = useAppStore((s) => s.updateProfile);

  useEffect(() => {
    registerClerkTokenGetter(() => getToken());
    return () => registerClerkTokenGetter(null);
  }, [getToken]);

  useEffect(() => {
    if (!isLoaded || !isSignedIn || !user) return;
    const fullName =
      user.fullName?.trim() ||
      [user.firstName, user.lastName].filter(Boolean).join(' ').trim() ||
      user.username ||
      'Student';
    const email = user.primaryEmailAddress?.emailAddress || '';
    updateProfile({
      id: user.id,
      name: fullName,
      email,
    });
  }, [isLoaded, isSignedIn, user, updateProfile]);

  return null;
}

export function App() {
  return (
    <>
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        <FloatingDevBackground />
      </div>
      <ClerkProfileSync />
      <AppRoutes />
      <Toast />
    </>
  );
}
