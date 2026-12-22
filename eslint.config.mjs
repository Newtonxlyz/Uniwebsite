import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

export default defineConfig([
  globalIgnores([
    ".next/**",
    "node_modules/**",
    "_archive/**",
    "public/**",
    "tools/**",
    "scripts/**",
    "next-env.d.ts",
  ]),
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      // 存量数据访问类型逐步收敛；Next.js 16 升级不混入大规模 API 重写。
      "@typescript-eslint/no-explicit-any": "warn",
      // 读取 localStorage、加载远端数据属于与外部系统同步，保留规则提示但不阻断构建。
      "react-hooks/set-state-in-effect": "warn",
    },
  },
]);
