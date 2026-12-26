import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { ClerkProvider } from '@clerk/react';
import '@xyflow/react/dist/style.css';
import './styles/index.css';
import { App } from './App';
import { codeflowClerkAppearance } from './styles/clerkAppearance';

const PUBLISHABLE_KEY = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY;

function Root() {
  if (!PUBLISHABLE_KEY) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] p-6 text-[#172033]">
        <div className="max-w-md rounded-[14px] border border-[#E5E7EB] bg-white p-6 shadow-card">
          <h1 className="text-lg font-bold">Clerk Publishable Key Required</h1>
          <p className="mt-2 text-sm text-[#64748B]">
            Add <code className="rounded bg-[#F1F5F9] px-1.5 py-0.5 font-mono text-xs">VITE_CLERK_PUBLISHABLE_KEY</code> to your root <code className="rounded bg-[#F1F5F9] px-1.5 py-0.5 font-mono text-xs">.env</code> file and restart the Vite dev server.
          </p>
        </div>
      </div>
    );
  }

  return (
    <ClerkProvider
      publishableKey={PUBLISHABLE_KEY}
      signInUrl="/login"
      signUpUrl="/signup"
      signInFallbackRedirectUrl="/dashboard"
      signUpFallbackRedirectUrl="/onboarding"
      afterSignOutUrl="/"
      appearance={codeflowClerkAppearance}
    >
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </ClerkProvider>
  );
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <Root />
  </React.StrictMode>
);
