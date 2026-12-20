import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { Button } from "../components/Button";

export type AppLanguage = "te" | "en";
const LanguageContext = createContext<{ language: AppLanguage; setLanguage: (language: AppLanguage) => void } | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<AppLanguage | null>(() => {
    try { const saved = localStorage.getItem("ahcwa-language"); return saved === "te" || saved === "en" ? saved : null; }
    catch { return null; }
  });
  const setLanguage = (next: AppLanguage) => {
    try { localStorage.setItem("ahcwa-language", next); } catch { /* storage may be unavailable */ }
    setLanguageState(next);
  };
  useEffect(() => { if (language) document.documentElement.lang = language === "te" ? "te" : "en"; }, [language]);

  if (!language) return (
    <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24, background: "var(--background)", color: "var(--foreground)", fontFamily: "var(--font-family-base)" }}>
      <section style={{ width: "100%", maxWidth: 380, padding: 28, background: "var(--card)", border: "1px solid var(--border)", borderRadius: 12, textAlign: "center" }}>
        <h1 style={{ marginTop: 0 }}>Allwyn Colony · Water Bill</h1>
        <p style={{ color: "var(--muted-foreground)" }}>Choose your language to continue</p>
        <div style={{ display: "grid", gap: 12, marginTop: 24 }}>
          <Button size="lg" onClick={() => setLanguage("te")}>తెలుగు</Button>
          <Button size="lg" variant="outline" onClick={() => setLanguage("en")}>English</Button>
        </div>
      </section>
    </main>
  );
  return <LanguageContext.Provider value={{ language, setLanguage }}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  const value = useContext(LanguageContext);
  if (!value) throw new Error("useLanguage must be used inside LanguageProvider");
  return value;
}

export function LanguageSwitch() {
  const { language, setLanguage } = useLanguage();
  return <Button size="sm" variant="outline" onClick={() => setLanguage(language === "te" ? "en" : "te")} aria-label="Change language">{language === "te" ? "English" : "తెలుగు"}</Button>;
}

export const tr = (language: AppLanguage, telugu: string, english: string) => language === "te" ? telugu : english;
