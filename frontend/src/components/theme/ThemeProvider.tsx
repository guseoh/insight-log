"use client";

/**
 * 라이트/다크/시스템 테마 상태 관리 컨텍스트 및 훅 모듈.
 * {@code localStorage} 저장과 {@code data-theme} 속성 반영, OS 설정 변경 추적을 수행한다.
 */

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

export type ThemePreference = "light" | "dark" | "system";
export type ResolvedTheme = "light" | "dark";

const STORAGE_KEY = "insightlog-theme";

interface ThemeContextValue {
  preference: ThemePreference;
  resolvedTheme: ResolvedTheme;
  setPreference: (next: ThemePreference) => void;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

function resolveSystemTheme(): ResolvedTheme {
  if (typeof window === "undefined") return "light";
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function applyThemeToDocument(resolved: ResolvedTheme): void {
  document.documentElement.setAttribute("data-theme", resolved);
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [preference, setPreferenceState] = useState<ThemePreference>("system");
  const [resolvedTheme, setResolvedTheme] = useState<ResolvedTheme>("light");

  useEffect(() => {
    let initialPref: ThemePreference = "system";
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved === "light" || saved === "dark" || saved === "system") {
        initialPref = saved;
      }
    } catch {
      // storage 접근 불가 시 system 기본값 유지
    }
    const initialResolved = initialPref === "system" ? resolveSystemTheme() : initialPref;
    applyThemeToDocument(initialResolved);

    const frame = window.requestAnimationFrame(() => {
      setPreferenceState(initialPref);
      setResolvedTheme(initialResolved);
    });

    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const handleChange = () => {
      setPreferenceState((current) => {
        if (current === "system") {
          const next = media.matches ? "dark" : "light";
          applyThemeToDocument(next);
          setResolvedTheme(next);
        }
        return current;
      });
    };
    media.addEventListener("change", handleChange);
    return () => {
      window.cancelAnimationFrame(frame);
      media.removeEventListener("change", handleChange);
    };
  }, []);

  const setPreference = useCallback((next: ThemePreference) => {
    setPreferenceState(next);
    const resolved = next === "system" ? resolveSystemTheme() : next;
    setResolvedTheme(resolved);
    applyThemeToDocument(resolved);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // storage 저장 실패는 무시한다.
    }
  }, []);

  const toggleTheme = useCallback(() => {
    setPreference(resolvedTheme === "dark" ? "light" : "dark");
  }, [resolvedTheme, setPreference]);

  return (
    <ThemeContext.Provider value={{ preference, resolvedTheme, setPreference, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

/**
 * 현재 테마 상태와 전환 함수를 반환하는 훅.
 */
export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error("useTheme must be used within ThemeProvider");
  }
  return ctx;
}
