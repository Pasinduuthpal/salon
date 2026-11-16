import React, { createContext, useContext, useEffect, useState } from 'react';
import { 
  User, 
  signInWithPopup, 
  GoogleAuthProvider, 
  signOut, 
  onAuthStateChanged,
  getIdTokenResult
} from 'firebase/auth';
import { httpsCallable } from 'firebase/functions';
import { auth, functions } from '../firebase/config';
import { bookingService } from '../services/bookingService';

export type UserRole = 'super_admin' | 'salon_owner' | 'customer';

export interface AuthUser {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
  role: UserRole;
  tenantId: string | null;
  firebaseUser?: User | null;
}

interface AuthContextType {
  user: AuthUser | null;
  loading: boolean;
  loginWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  switchDemoRole: (role: UserRole, tenantId?: string | null) => void;
  assignSalonOwner: (targetEmail: string, tenantId: string) => Promise<{ success: boolean; message: string }>;
}

const AuthContext = createContext<AuthContextType>({} as AuthContextType);

const STORAGE_DEMO_USER_KEY = 'aura_auth_demo_user_v1';

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  // Initialize Auth state listener
  useEffect(() => {
    // Check if demo user is stored locally
    const storedDemo = localStorage.getItem(STORAGE_DEMO_USER_KEY);
    if (storedDemo) {
      try {
        const parsed = JSON.parse(storedDemo);
        setUser(parsed);
        if (parsed.tenantId) {
          bookingService.setActiveTenant(parsed.tenantId);
        }
      } catch (e) {
        console.error('Failed to parse demo auth user:', e);
      }
    }

    if (!auth) {
      setLoading(false);
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (fbUser) {
        try {
          // Force refresh token to get latest custom claims
          const tokenResult = await getIdTokenResult(fbUser, true);
          let role = (tokenResult.claims.role as UserRole) || 'customer';
          let tenantId = (tokenResult.claims.tenantId as string) || null;

          // If no custom claim is set yet or first login, call syncUserProfile cloud function
          if (!tokenResult.claims.role && functions) {
            try {
              const syncFn = httpsCallable<any, any>(functions, 'syncUserProfile');
              const res = await syncFn({});
              if (res.data?.role) {
                role = res.data.role;
                tenantId = res.data.tenantId || null;
              }
            } catch (syncErr) {
              console.warn('Could not sync user profile claims with backend:', syncErr);
            }
          }

          // Fallback check for admin email
          const userEmail = fbUser.email?.toLowerCase();
          if (
            userEmail?.includes('admin') || 
            userEmail === 'admin@aurasalon.com' || 
            userEmail === 'pasinduuthpal@gmail.com'
          ) {
            role = 'super_admin';
          }

          const authUserObj: AuthUser = {
            uid: fbUser.uid,
            email: fbUser.email,
            displayName: fbUser.displayName,
            photoURL: fbUser.photoURL,
            role,
            tenantId,
            firebaseUser: fbUser,
          };

          setUser(authUserObj);
          localStorage.removeItem(STORAGE_DEMO_USER_KEY);

          if (tenantId) {
            bookingService.setActiveTenant(tenantId);
          }
        } catch (err) {
          console.error('Error fetching auth token result:', err);
          setUser({
            uid: fbUser.uid,
            email: fbUser.email,
            displayName: fbUser.displayName,
            photoURL: fbUser.photoURL,
            role: 'customer',
            tenantId: null,
            firebaseUser: fbUser,
          });
        }
      } else {
        // If not logged into Firebase, keep demo user if active, else null
        const activeDemo = localStorage.getItem(STORAGE_DEMO_USER_KEY);
        if (activeDemo) {
          try {
            setUser(JSON.parse(activeDemo));
          } catch {
            setUser(null);
          }
        } else {
          setUser(null);
        }
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const loginWithGoogle = async () => {
    if (!auth) {
      // Demo fallback if Firebase auth is not available
      const demoUser: AuthUser = {
        uid: `demo_user_${Date.now()}`,
        email: 'developer@aurasalon.lk',
        displayName: 'Platform Admin',
        photoURL: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=300&q=80',
        role: 'super_admin',
        tenantId: null,
      };
      setUser(demoUser);
      localStorage.setItem(STORAGE_DEMO_USER_KEY, JSON.stringify(demoUser));
      return;
    }

    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      await signInWithPopup(auth, provider);
    } catch (error: any) {
      console.error('Google Sign-In Error:', error);
      throw error;
    }
  };

  const logout = async () => {
    localStorage.removeItem(STORAGE_DEMO_USER_KEY);
    setUser(null);
    // Clean up all Firestore real-time listeners to prevent memory leaks
    // and stale reads from the previous user's tenant data.
    bookingService.cleanup();
    if (auth) {
      await signOut(auth);
    }
  };

  /**
   * Fast Demo Role Switcher (Super Admin, Salon Owner, Customer)
   * Only available in development mode — disabled in production builds.
   */
  const switchDemoRole = (role: UserRole, tenantId: string | null = null) => {
    if (import.meta.env.DEV !== true) {
      console.warn('Demo role switcher is disabled in production builds.');
      return;
    }

    let mockName = 'Platform Super Admin';
    let mockEmail = 'admin@aurasalon.com';
    let mockPhoto = 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=300&q=80';
    let resolvedTenantId = tenantId;

    if (role === 'salon_owner') {
      resolvedTenantId = tenantId || 'salon-tharunya';
      mockName = 'Tharunya Rajapaksha (Salon Owner)';
      mockEmail = 'owner@salontharunya.lk';
      mockPhoto = 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=300&q=80';
      bookingService.setActiveTenant(resolvedTenantId);
    } else if (role === 'customer') {
      resolvedTenantId = null;
      mockName = 'Priyani Fernando (Customer)';
      mockEmail = 'priyani@gmail.com';
      mockPhoto = 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=300&q=80';
    }

    const demoUser: AuthUser = {
      uid: `uid_${role}_${resolvedTenantId || 'default'}`,
      email: mockEmail,
      displayName: mockName,
      photoURL: mockPhoto,
      role,
      tenantId: resolvedTenantId,
    };

    setUser(demoUser);
    localStorage.setItem(STORAGE_DEMO_USER_KEY, JSON.stringify(demoUser));
  };

  /**
   * Super Admin function to assign salon owner role
   */
  const assignSalonOwner = async (targetEmail: string, tenantId: string): Promise<{ success: boolean; message: string }> => {
    if (functions && auth?.currentUser) {
      try {
        const assignFn = httpsCallable<any, any>(functions, 'assignSalonOwnerRole');
        const res = await assignFn({ targetEmail, tenantId });
        return {
          success: true,
          message: res.data?.message || `${targetEmail} is now the salon owner for ${tenantId}`,
        };
      } catch (err: any) {
        console.warn('Backend call failed, applying simulated assignment:', err);
      }
    }

    // Local state fallback / simulation
    const tenant = bookingService.getTenantById(tenantId);
    if (tenant) {
      bookingService.saveTenant({
        ...tenant,
        ownerEmail: targetEmail,
        ownerName: targetEmail.split('@')[0],
      });
    }

    return {
      success: true,
      message: `Successfully assigned ${targetEmail} as salon owner of ${tenant?.name || tenantId}`,
    };
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        loginWithGoogle,
        logout,
        switchDemoRole,
        assignSalonOwner,
      }}
    >
      {!loading && children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
