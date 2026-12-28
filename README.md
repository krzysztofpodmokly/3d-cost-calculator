# 3D neon cost calculator

Single-user tool for tracking the production costs of custom 3D-printed LED neon signs. Built with Next.js, SQLite, and Drizzle ORM.

## Getting started

Requires Node.js and pnpm.

```bash
pnpm install
pnpm db:migrate
pnpm db:seed # optional sample data, inserted into an empty database only
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000).

The database is `data.db` in the repository root; set `DATABASE_URL` to use another file. Uploaded files are kept in `storage/`; set `STORAGE_DIR` to use another directory. Back up both together.

## Checks

```bash
pnpm typecheck
pnpm lint
pnpm test
pnpm format:check
```

## Documentation

- [GLOSSARY.md](GLOSSARY.md): domain terms
- [docs/](docs): domain rules, data, UI, scope, and testing
- [AGENTS.md](AGENTS.md): instructions for AI agents
