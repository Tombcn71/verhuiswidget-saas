/**
 * Marketplace-groen (zoals de homepage): primaire kleur, focusring, sidebar en de
 * brand-kleuren (logo, badges). Ook Clerk (inloggen/registreren) leest deze variabelen.
 */
export const GROEN_THEMA = `
:root {
  --primary: #1f9d55; --ring: #1f9d55;
  --sidebar-primary: #1f9d55; --sidebar-ring: #1f9d55;
  --sidebar-accent: #ecf8f1; --sidebar-accent-foreground: #17803f;
  --brand-50: #ecf8f1; --brand-100: #d3efdf;
  --brand-600: #1f9d55; --brand-700: #17803f;
}
.dark {
  --primary: #5cc98a; --primary-foreground: #0b1f14; --ring: #5cc98a;
  --sidebar-primary: #5cc98a; --sidebar-primary-foreground: #0b1f14;
  --sidebar-accent: #12301f; --sidebar-accent-foreground: #7fd9a4;
}`;

export function GreenTheme() {
  return <style>{GROEN_THEMA}</style>;
}

/** Achtergrond van de inlog-/registratiepagina's: lichtgroen naar wit, zoals de homepage. */
export const AUTH_BG = "bg-linear-to-b from-[#ecf8f1] to-background";
