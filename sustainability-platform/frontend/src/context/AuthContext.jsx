import React, { createContext, useState, useEffect } from 'react';
import authService from '../api/authService';
import userService from '../api/userService';

export const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    async function rehydrate() {
      const savedToken = localStorage.getItem('vayu_token');
      const savedUser = localStorage.getItem('vayu_user');

      if (!savedToken) {
        if (active) setLoading(false);
        return;
      }

      if (active) {
        setToken(savedToken);
      }

      if (savedUser) {
        try {
          const parsed = JSON.parse(savedUser);
          if (active) setUser(parsed);
        } catch (e) {
          localStorage.removeItem('vayu_user');
        }
      }

      try {
        const profile = await userService.getProfile();
        if (active && profile) {
          const nextUser = {
            id: profile.id,
            name: profile.name,
            email: profile.email,
            role: profile.role
          };
          setUser(nextUser);
          localStorage.setItem('vayu_user', JSON.stringify(nextUser));
        }
      } catch (err) {
        if (active && (err?.status === 401 || err?.status === 403)) {
          setToken(null);
          setUser(null);
          localStorage.removeItem('vayu_token');
          localStorage.removeItem('vayu_user');
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    rehydrate();
    return () => {
      active = false;
    };
  }, []);

  const login = async (credentials) => {
    const data = await authService.login(credentials);
    setToken(data.token);
    setUser(data.user);
    localStorage.setItem('vayu_token', data.token);
    localStorage.setItem('vayu_user', JSON.stringify(data.user));
    return data;
  };

  const register = async (formData) => {
    const data = await authService.register(formData);
    setToken(data.token);
    setUser(data.user);
    localStorage.setItem('vayu_token', data.token);
    localStorage.setItem('vayu_user', JSON.stringify(data.user));
    localStorage.setItem('vayu.welcomeCard', JSON.stringify({
      name: data?.user?.name || formData?.name || '',
      role: data?.user?.role || 'USER',
      organizationName: formData?.organizationName || ''
    }));
    return data;
  };

  const loginWithGoogle = async (payload) => {
    const data = await authService.googleAuth(payload);
    setToken(data.token);
    setUser(data.user);
    localStorage.setItem('vayu_token', data.token);
    localStorage.setItem('vayu_user', JSON.stringify(data.user));
    if (data?.newUser) {
      localStorage.setItem('vayu.welcomeCard', JSON.stringify({
        name: data?.user?.name || '',
        role: data?.user?.role || 'USER',
        organizationName: payload?.organizationName || ''
      }));
    }
    return data;
  };

  const logout = () => {
    setToken(null);
    setUser(null);
    localStorage.removeItem('vayu_token');
    localStorage.removeItem('vayu_user');
    localStorage.removeItem('vayu.welcomeCard');
  };

  const updateUserSummary = (updatedUser) => {
    setUser(updatedUser);
    localStorage.setItem('vayu_user', JSON.stringify(updatedUser));
  };

  const role = user?.role || null;
  const isAdmin = role === 'ADMIN';
  const isOrganization = role === 'ORGANIZATION';

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        role,
        isAdmin,
        isOrganization,
        loading,
        isAuthenticated: !!token,
        login,
        register,
        loginWithGoogle,
        logout,
        updateUserSummary
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
