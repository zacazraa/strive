import { execFile } from "node:child_process";
import path from "node:path";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";

const execFileAsync = promisify(execFile);
const root = path.dirname(fileURLToPath(import.meta.url));
const workbookPath = path.join(root, "knowledge-base.xlsx");
const importerPath = path.join(root, "scripts", "kb_import_xlsx.py");

function knowledgeBaseWorkbookWatcher(): Plugin {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let syncing = false;
  let rerunRequested = false;

  return {
    name: "offbeat-knowledge-base-workbook-watcher",
    apply: "serve",
    configureServer(server) {
      const synchronize = async () => {
        if (syncing) {
          rerunRequested = true;
          return;
        }

        syncing = true;
        do {
          rerunRequested = false;
          try {
            const { stdout, stderr } = await execFileAsync(
              process.env.PYTHON ?? "python3",
              [importerPath],
              { cwd: root, maxBuffer: 2 * 1024 * 1024 },
            );
            const message = [stdout, stderr].filter(Boolean).join("\n").trim();
            server.config.logger.info(
              `[knowledge-base] Workbook saved and website data updated.${message ? `\n${message}` : ""}`,
            );
            server.ws.send({ type: "full-reload", path: "*" });
          } catch (error) {
            const failure = error as Error & { stdout?: string; stderr?: string };
            const details = [failure.stdout, failure.stderr, failure.message]
              .filter(Boolean)
              .join("\n")
              .trim();
            server.config.logger.error(
              `[knowledge-base] Workbook validation failed. The website is still using the last valid data.\n${details}`,
            );
          }
        } while (rerunRequested);
        syncing = false;
      };

      const scheduleSync = () => {
        if (timer) clearTimeout(timer);
        // Excel may emit several change/add events while replacing the workbook.
        timer = setTimeout(() => void synchronize(), 500);
      };

      server.watcher.add(workbookPath);
      server.watcher.on("all", (event, changedPath) => {
        if (
          (event === "add" || event === "change")
          && path.resolve(changedPath) === workbookPath
        ) {
          scheduleSync();
        }
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), knowledgeBaseWorkbookWatcher()],
  server: { port: 5180, strictPort: true },
});
