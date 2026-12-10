import type { ReactNode } from 'react';
import './globals.css';
// The <html> element is rendered by app/[locale]/layout.tsx, so each language
// renders statically from its route (audit 2026-12 PERF-02). Only the global
// not-found page renders outside a language and brings its own <html>.
export default function RootLayout({ children }: { children: ReactNode }) {
  return children;
}
