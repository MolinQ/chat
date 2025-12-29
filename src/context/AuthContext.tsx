import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";

export type AuthUser = {
  id: string;
  name: string;
  email: string;
};

type AuthContextValue = {
  user: AuthUser | null;
  token: string | null;
  isAuthenticated: boolean;
  login: (args: { email: string; password: string }) => Promise<void>;
  register: (args: {
    name: string;
    email: string;
    password: string;
  }) => Promise<void>;
  logout: () => void;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [token, setToken] = useState<string | null>(null);

  const login = useCallback(
    async ({ email }: { email: string; password: string }) => {
      const mockToken = "demo-token";
      const mockUser: AuthUser = {
        id: "u1",
        name: email.split("@")[0] || "User",
        email,
      };
      setUser(mockUser);
      setToken(mockToken);
    },
    []
  );

  const register = useCallback(
    async ({
      name,
      email,
    }: {
      name: string;
      email: string;
      password: string;
    }) => {
      const mockToken = "demo-token";
      const mockUser: AuthUser = { id: "u1", name, email };
      setUser(mockUser);
      setToken(mockToken);
    },
    []
  );

  const logout = useCallback(() => {
    setUser(null);
    setToken(null);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      token,
      isAuthenticated: Boolean(token),
      login,
      register,
      logout,
    }),
    [login, logout, register, token, user]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
