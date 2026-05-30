import { useState, useEffect, useCallback } from 'react';
import { CognitoUserSession } from 'amazon-cognito-identity-js';
import { signIn as authSignIn, signOut as authSignOut, getCurrentSession } from '../lib/auth';

interface AuthState {
  isAuthenticated: boolean;
  isLoading: boolean;
  session: CognitoUserSession | null;
  error: string | null;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => void;
}

export function useAuth(): AuthState {
  const [session, setSession] = useState<CognitoUserSession | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getCurrentSession().then(s => {
      setSession(s);
      setIsLoading(false);
    });
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    setError(null);
    try {
      const s = await authSignIn(email, password);
      setSession(s);
    } catch (e: any) {
      setError(e.message || 'Sign in failed');
      throw e;
    }
  }, []);

  const signOut = useCallback(() => {
    authSignOut();
    setSession(null);
  }, []);

  return {
    isAuthenticated: !!session?.isValid(),
    isLoading,
    session,
    error,
    signIn,
    signOut,
  };
}
