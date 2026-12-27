import { readFileSync } from "node:fs";

/** Reads the shell command from the hook payload, with quoted text removed. */
export function readCommand() {
  const input = JSON.parse(readFileSync(0, "utf8"));
  return (input.tool_input?.command ?? "")
    .replace(/<<-?\s*(['"]?)(\w+)\1[\s\S]*?\n\s*\2(?=\s|$)/g, "")
    .replace(/@(['"])\r?\n[\s\S]*?\r?\n\1@/g, '""')
    .replace(/"(?:[^"\\]|\\.)*"|'[^']*'/g, '""');
}

/** Matches `pattern` only where the shell would start a new command. */
export function startsCommand(command, pattern) {
  return new RegExp(
    `(?:^|[;&|\\n({])\\s*(?:\\w+=\\S*\\s+)*(?:${pattern})(?![\\w-])`
  ).test(command);
}

/** Exit code 2 blocks the tool call and shows the message to the agent. */
export function block(message) {
  process.stderr.write(`${message}\n`);
  process.exitCode = 2;
}
