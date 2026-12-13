import nextConfig from "eslint-config-next/core-web-vitals";
import tsConfig from "eslint-config-next/typescript";

const config = [
  {
    ignores: [
      ".next/**",
      "node_modules/**",
      "playwright-report/**",
      "test-results/**",
      "data/**",
      "public/sw.js",
    ],
  },
  ...nextConfig,
  ...tsConfig,
];

export default config;
