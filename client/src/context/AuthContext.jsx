import React, { createContext, useContext, useEffect, useState } from 'react';
import { authAPI } from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('supportai_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('supportai_token');
    if (!token) {
      setLoading(false);
      return;
    }
    authAPI
      .me()
      .then(({ data }) => {
        setUser(data.user);
        localStorage.setItem('supportai_user', JSON.stringify(data.user));
      })
      .catch(() => {
        localStorage.removeItem('supportai_token');
        localStorage.removeItem('supportai_user');
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);

  const login = async (email, password) => {
    const { data } = await authAPI.login({ email, password });
    localStorage.setItem('supportai_token', data.token);
    localStorage.setItem('supportai_user', JSON.stringify(data.user));
    setUser(data.user);
    return data.user;
  };

  const register = async (payload) => {
    const { data } = await authAPI.register(payload);
    localStorage.setItem('supportai_token', data.token);
    localStorage.setItem('supportai_user', JSON.stringify(data.user));
    setUser(data.user);
    return data.user;
  };

  const logout = () => {
    localStorage.removeItem('supportai_token');
    localStorage.removeItem('supportai_user');
    setUser(null);
  };

  const refreshUser = (updated) => {
    setUser(updated);
    localStorage.setItem('supportai_user', JSON.stringify(updated));
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
