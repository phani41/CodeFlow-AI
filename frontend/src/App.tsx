import { useEffect } from 'react';
import { useAuth, useUser } from '@clerk/react';
import { registerClerkTokenGetter } from './api';
import { Toast } from './components/ui/Toast';
import { FloatingDevBackground } from './components/background/FloatingDevBackground';
import { AppRoutes } from './routes/AppRoutes';
import { useAppStore } from './store/useAppStore';

function ClerkProfileSync() {
  const { isLoaded, isSignedIn, userId, getToken } = useAuth();
  const { user } = useUser();
  const hydratedClerkId = useAppStore((s) => s.hydratedClerkId);
  const setClerkSeedIdentity = useAppStore((s) => s.setClerkSeedIdentity);
  const hydrateCoreWorkspace = useAppStore((s) => s.hydrateCoreWorkspace);
  const resetSessionData = useAppStore((s) => s.resetSessionData);

  useEffect(() => {
    registerClerkTokenGetter(() => getToken());
    return () => registerClerkTokenGetter(null);
  }, [getToken]);

  useEffect(() => {
    if (!isLoaded) return;

    if (!isSignedIn || !userId) {
      if (hydratedClerkId !== null) {
        resetSessionData();
      }
      return;
    }

    if (hydratedClerkId === userId) return;

    const fullName =
      user?.fullName?.trim() ||
      [user?.firstName, user?.lastName].filter(Boolean).join(' ').trim() ||
      user?.username ||
      'Student';
    const email = user?.primaryEmailAddress?.emailAddress || '';
    const avatarUrl = user?.imageUrl || null;

    if (hydratedClerkId && hydratedClerkId !== userId) {
      resetSessionData();
    }
    setClerkSeedIdentity(userId, { name: fullName, email, avatarUrl });
    void hydrateCoreWorkspace();
  }, [
    isLoaded,
    isSignedIn,
    userId,
    user,
    hydratedClerkId,
    setClerkSeedIdentity,
    hydrateCoreWorkspace,
    resetSessionData,
  ]);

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
