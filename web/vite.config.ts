import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  // base الافتراضي './' يناسب تطبيق APK (ملفات محلية).
  // لنشر GitHub Pages اضبط VITE_BASE=/pulsechat/ عند البناء.
  base: process.env.VITE_BASE ?? "./",
  server: { port: 5173 },
  build: { outDir: "dist", sourcemap: false },
});
