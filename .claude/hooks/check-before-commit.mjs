import { spawn } from "node:child_process";
import { block, readCommand, startsCommand } from "./command.mjs";

const checks = ["typecheck", "lint", "test", "format:check"];

function run(check) {
  return new Promise((resolve) => {
    const child = spawn(`pnpm ${check}`, {
      shell: true,
      stdio: ["ignore", "pipe", "pipe"],
      cwd: process.env.CLAUDE_PROJECT_DIR,
    });
    let output = "";
    child.stdout.on("data", (data) => (output += data));
    child.stderr.on("data", (data) => (output += data));
    child.on("error", (error) =>
      resolve({ check, passed: false, output: String(error) })
    );
    child.on("close", (code) => resolve({ check, passed: code === 0, output }));
  });
}

if (startsCommand(readCommand(), "git(?:\\s+-[cC]\\s+\\S+)*\\s+commit")) {
  const results = await Promise.all(checks.map(run));
  const failed = results.filter((result) => !result.passed);
  if (failed.length > 0) {
    block(
      failed
        .map(
          ({ check, output }) =>
            `Commit blocked: \`pnpm ${check}\` failed.\n${output.slice(-3000)}`
        )
        .join("\n\n")
    );
  }
}
