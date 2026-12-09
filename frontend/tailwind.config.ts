import type { Config } from "tailwindcss";

// Tailwind only supplies the preflight reset and a few utilities such as sr-only; styling lives in CSS Modules.
const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: { extend: {} },
  plugins: [],
};
export default config;
