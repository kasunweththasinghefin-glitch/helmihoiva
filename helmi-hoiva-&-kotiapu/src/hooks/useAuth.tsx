import React, { createContext, useContext, useState, useEffect } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { auth, db } from '../lib/firebase';

type Role = 'admin' | 'staff' | 'customer';

interface UserProfile {
  uid: string;
  email: string;
  role: Role;
  displayName: string;
}

interface AuthContextType {
  user: User | null;
  profile: UserProfile | null;
  loading: boolean;
  isAdmin: boolean;
  isStaff: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      try {
        setUser(user);
        if (user) {
          const docRef = doc(db, 'users', user.uid);
          const docSnap = await getDoc(docRef);
          
          if (docSnap.exists()) {
            setProfile(docSnap.data() as UserProfile);
          } else {
            // Check if this email was invited as staff
            let initialRole = 'customer';
            let initialDisplayName = user.displayName || '';
            let inviteData: any = null;
            
            try {
              const inviteRef = doc(db, 'staff_invites', user.email?.toLowerCase() || '');
              const inviteSnap = await getDoc(inviteRef);
              if (inviteSnap.exists()) {
                inviteData = inviteSnap.data();
                initialRole = inviteData.role || 'staff';
                initialDisplayName = inviteData.displayName || initialDisplayName;
                console.log("Found staff invite for:", user.email);
              }
            } catch (e) {
              console.error("Error checking staff invites:", e);
            }

            // Default role for new users
            const newProfile: UserProfile = {
              uid: user.uid,
              email: user.email || '',
              role: initialRole as any,
              displayName: initialDisplayName,
            };
            await setDoc(docRef, newProfile);

            // If it was a staff invite, create the staff profile document
            if (inviteData && initialRole === 'staff') {
              await setDoc(doc(db, 'staffProfiles', user.uid), {
                uid: user.uid,
                displayName: initialDisplayName,
                photoUrl: inviteData.photoUrl || '',
                experience: inviteData.experience || '',
                finnishSkill: inviteData.finnishSkill || 'basic',
                phone: inviteData.phone || '',
                availability: ''
              });
            }

            setProfile(newProfile);
          }
        } else {
          setProfile(null);
        }
      } catch (error) {
        console.error("Auth error:", error);
      } finally {
        setLoading(false);
      }
    });

    return () => unsubscribe();
  }, []);

  const isAdmin = profile?.role === 'admin' || user?.email === 'kasunweththasinghefin@gmail.com';
  const isStaff = profile?.role === 'staff' || isAdmin;

  return (
    <AuthContext.Provider value={{ user, profile, loading, isAdmin, isStaff }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
};
