import { spawn } from "node:child_process";

const api = spawn(process.execPath, ["server/index.ts"], {
  stdio: "inherit",
  env: { ...process.env, APP_ORIGIN: process.env.APP_ORIGIN || "http://127.0.0.1:5173" },
});
const web = spawn(process.execPath, ["node_modules/vite/bin/vite.js", "--host", "127.0.0.1", "--port", "5173"], {
  stdio: "inherit",
  env: process.env,
});

function stop() {
  api.kill();
  web.kill();
}

process.on("SIGINT", stop);
process.on("SIGTERM", stop);
api.on("exit", (code) => {
  web.kill();
  process.exit(code ?? 0);
});
