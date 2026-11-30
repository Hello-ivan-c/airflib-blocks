import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    setupFiles: ["@airflib/test-utils/setup"],
    include: ["**/*.test.{ts,tsx}"],
    exclude: ["node_modules"],
  },
});
