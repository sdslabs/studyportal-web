import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import fs from "node:fs";
import path from "node:path";

function pdfWorkerPlugin(): Plugin {
  const syncWorker = () => {
    try {
      const src = path.resolve(__dirname, "node_modules/pdfjs-dist/legacy/build/pdf.worker.min.mjs");
      const destDir = path.resolve(__dirname, "public");
      const dest = path.resolve(destDir, "pdf.worker.min.js");
      if (!fs.existsSync(destDir)) {
        fs.mkdirSync(destDir, { recursive: true });
      }
      if (fs.existsSync(src)) {
        const srcContent = fs.readFileSync(src);
        if (!fs.existsSync(dest) || !srcContent.equals(fs.readFileSync(dest))) {
          fs.writeFileSync(dest, srcContent);
        }
      }
    } catch (err) {
      console.warn("Could not sync pdf.worker.min.js to public directory:", err);
    }
  };

  return {
    name: "copy-pdf-worker",
    configResolved() {
      syncWorker();
    },
    buildStart() {
      syncWorker();
    },
  };
}

export default defineConfig({
  plugins: [react(), pdfWorkerPlugin()],
  server: {
    port: 5173,
    host: true,
  },
});

