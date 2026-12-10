import React from "react";
import { User as FirebaseAuthUser } from "firebase/auth";
import { AuthLocaleText } from "./authLocales";
import { AuthFormPanel } from "./AuthFormPanel";

interface UnauthenticatedAuthViewProps {
  at: AuthLocaleText;
  tAuth: {
    loginTitle: string;
    signingIn: string;
    firebaseNotConfigured?: string;
  };
  onLogin: (fbUser: FirebaseAuthUser) => Promise<void>;
  onClose?: () => void;
  onBusyChange?: (busy: boolean) => void;
}

export const UnauthenticatedAuthView: React.FC<UnauthenticatedAuthViewProps> = ({
  at,
  tAuth,
  onLogin,
  onClose,
  onBusyChange,
}) => {
  return (
    <AuthFormPanel
      onLogin={onLogin}
      onClose={onClose}
      onBusyChange={onBusyChange}
      continueGoogleLabel={at.continueGoogle || tAuth.loginTitle}
      signingInLabel={tAuth.signingIn}
      firebaseNotConfiguredLabel={tAuth.firebaseNotConfigured}
    />
  );
};
