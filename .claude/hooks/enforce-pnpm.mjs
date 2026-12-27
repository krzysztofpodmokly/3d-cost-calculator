import { block, readCommand, startsCommand } from "./command.mjs";

if (
  startsCommand(readCommand(), "(?:npm|npx|yarn|bun|bunx)(?:\\.cmd|\\.exe)?")
) {
  block(
    "This project uses pnpm only. Use `pnpm`, `pnpm exec`, or `pnpm dlx` instead of npm, npx, yarn, or bun."
  );
}
