import { spawn } from "node:child_process";

const [nodeEnv, command, ...args] = process.argv.slice(2);
if (!nodeEnv || !command) {
  console.error("Usage: node scripts/run-env.mjs <NODE_ENV> <command> [args...]");
  process.exit(1);
}

const child = spawn(command, args, {
  stdio: "inherit",
  shell: process.platform === "win32",
  env: { ...process.env, NODE_ENV: nodeEnv },
});

child.on("exit", (code, signal) => {
  if (signal) process.kill(process.pid, signal);
  process.exit(code ?? 0);
});
