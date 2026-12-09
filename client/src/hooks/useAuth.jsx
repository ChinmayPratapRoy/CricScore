import { createContext, useContext, useEffect, useState } from 'react';
import { fetchCurrentUser, loginUser, registerUser, updateProfile } from '../api/auth.js';
import { getStoredToken, setStoredToken } from '../api/http.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [guest, setGuest] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = getStoredToken();
    if (!token) {
      setLoading(false);
      return;
    }
    fetchCurrentUser()
      .then((res) => {
        setUser(res.user);
        setGuest(false);
      })
      .catch(() => {
        setStoredToken('');
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);

  async function login(email, password) {
    const res = await loginUser({ email, password });
    setStoredToken(res.token);
    setUser(res.user);
    setGuest(false);
    return res.user;
  }

  async function register(payload) {
    const res = await registerUser(payload);
    setStoredToken(res.token);
    setUser(res.user);
    setGuest(false);
    return res.user;
  }

  async function saveProfile(payload) {
    const res = await updateProfile(payload);
    setUser(res.user);
    return res.user;
  }

  function continueAsGuest() {
    setStoredToken('');
    setUser(null);
    setGuest(true);
  }

  function logout() {
    setStoredToken('');
    setUser(null);
    setGuest(false);
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        guest,
        loading,
        isAuthenticated: Boolean(user),
        login,
        register,
        saveProfile,
        continueAsGuest,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
