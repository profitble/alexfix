"use client";

import { useEffect, useState, createContext, useContext } from "react";
import { usePathname } from "next/navigation";

const LoadingContext = createContext<{
  startLoading: () => void;
}>({ startLoading: () => {} });

export function useLoading() {
  return useContext(LoadingContext);
}

export function LoadingIndicator() {
  const pathname = usePathname();
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(0);

  const startLoading = () => {
    setLoading(true);
    setProgress(0);
    const interval = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 90) {
          clearInterval(interval);
          return 90;
        }
        return prev + 10;
      });
    }, 50);
  };

  useEffect(() => {
    startLoading();
    const timer = setTimeout(() => {
      setProgress(100);
      setTimeout(() => {
        setLoading(false);
        setProgress(0);
      }, 200);
    }, 300);

    return () => clearTimeout(timer);
  }, [pathname]);

  if (!loading) return null;

  return (
    <div
      className="fixed top-0 left-0 right-0 h-0.5 z-[9999] bg-transparent"
    >
      <div
        className="h-full transition-all duration-300 ease-out"
        style={{
          backgroundColor: "#28954a",
          width: `${progress}%`,
        }}
      />
    </div>
  );
}

