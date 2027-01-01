import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  // Login/logout/session-expiry deliberately do a full page load so the httpOnly auth cookies are re-read by the proxy.
  { rules: { "@next/next/no-location-assign-relative-destination": "off" } },
  globalIgnores([".next/**", "out/**", "next-env.d.ts"]),
]);
