import React, { createContext } from "react";
import { UserProfile } from "../types";
import { startCheckoutSession } from "../services/billingService";

interface AuthContextValue {
  user: UserProfile | null;
  login: (user: UserProfile) => void;
  logout: () => void;
  upgradeToPro: (priceId: string, tenantId?: string) => Promise<string | null>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const useAuth = (): AuthContextValue => {
  const context = React.useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [user, setUser] = React.useState<UserProfile | null>(null);

  const login = (user: UserProfile) => {
    setUser(user);
  };

  const logout = () => {
    setUser(null);
  };

  const upgradeToPro = async (priceId: string): Promise<string | null> => {
    return startCheckoutSession({
      priceId,
      tier: "pro",
      successUrl: `${window.location.origin}/?session=success`,
      cancelUrl: `${window.location.origin}/?session=canceled`,
    });
  };

  return <AuthContext.Provider value={{ user, login, logout, upgradeToPro }}>{children}</AuthContext.Provider>;
};
