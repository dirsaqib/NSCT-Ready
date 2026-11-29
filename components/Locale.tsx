"use client";
import { createContext, useContext, useEffect } from "react";
import { t as tr, type Locale } from "@/lib/i18n";

const Ctx = createContext<{ locale: Locale; set: (l: Locale) => void }>({ locale: "en", set: () => {} });

/** The interface is English only. The provider stays so that existing t("key") calls keep working. */
export function LocaleProvider({ children }: { initial?: string; children: React.ReactNode }) {
  useEffect(() => {
    document.documentElement.lang = "en";
    document.documentElement.dir = "ltr";
  }, []);
  return <Ctx.Provider value={{ locale: "en", set: () => {} }}>{children}</Ctx.Provider>;
}

export function useT() {
  const { locale, set } = useContext(Ctx);
  return { t: (k: string) => tr(locale, k), locale, setLocale: set };
}
