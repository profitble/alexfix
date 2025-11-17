"use client";

import { ReactNode } from "react";
import { Theme } from "frosted-ui";

interface ThemeProviderProps {
  children: ReactNode;
}

export function ThemeProvider({ children }: ThemeProviderProps) {
  return (
    <Theme
      appearance="light"
      grayColor="gray"
      accentColor="blue"
      infoColor="sky"
      successColor="green"
      warningColor="yellow"
      dangerColor="red"
    >
      {children}
    </Theme>
  );
}

