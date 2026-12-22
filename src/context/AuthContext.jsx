import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { api } from '../api/client.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const refreshSession = useCallback(async () => {
    try {
      const data = await api.getMe();
      setUser(data.user || null);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshSession();
  }, [refreshSession]);

  const login = useCallback(async (userId, password) => {
    const data = await api.login(userId, password);
    setUser(data.user);
    return data.user;
  }, []);

  const loginStudent = useCallback(async (studentId, password) => {
    const data = await api.studentLogin(studentId, password);
    setUser(data.user);
    return data.user;
  }, []);

  const loginFaculty = useCallback(async (facultyId, password) => {
    const data = await api.facultyLogin(facultyId, password);
    setUser(data.user);
    return data.user;
  }, []);

  const loginAdmin = useCallback(async (adminId, password) => {
    const data = await api.adminLogin(adminId, password);
    setUser(data.user);
    return data.user;
  }, []);

  const setAuthenticatedUser = useCallback((nextUser) => {
    setUser(nextUser || null);
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.logout();
    } finally {
      setUser(null);
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isAuthenticated: Boolean(user),
        login,
        loginStudent,
        loginFaculty,
        loginAdmin,
        setAuthenticatedUser,
        logout,
        refreshSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used inside an AuthProvider.');
  }
  return context;
}
