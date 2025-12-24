import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    host: true,
    port: parseInt(process.env.PORT) || 5173,
  },
  preview: {
    host: true,
    port: parseInt(process.env.PORT) || 8080,
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          vendor: ["react", "react-dom"],
          three: ["three", "@react-three/fiber", "@react-three/drei"],
          mediapipe: ["@mediapipe/hands", "@mediapipe/camera_utils"],
        },
      },
    },
    chunkSizeWarningLimit: 1000,
  },
});
