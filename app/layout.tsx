import type { Metadata } from "next";
import "frosted-ui/styles.css";
import "./globals.css";
import { ThemeProvider } from "../components/theme";
import { Toaster } from "sonner";
import Sidebar from "../components/sidebar";
import { SidebarInset } from "../components/shadcn/sidebar";
import { ErrorBoundary } from "../components/error-boundary";
import { LoadingIndicator } from "../components/refresh";

export const metadata: Metadata = {
  title: "Kalshi",
  description: "Kalshi Dashboard",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <ThemeProvider>
          <LoadingIndicator />
          <Sidebar>
            <SidebarInset>
              <ErrorBoundary>
                {children}
              </ErrorBoundary>
            </SidebarInset>
          </Sidebar>
          <Toaster position="bottom-right" icons={undefined} />
        </ThemeProvider>
      </body>
    </html>
  );
}
