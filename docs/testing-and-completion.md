# Testing and completion workflow

## Before implementation

- Inspect the repository structure, package manager, scripts, dependencies, and existing patterns relevant to the task.
- Identify the smallest change that satisfies the request.
- If a decision blocks implementation and cannot be resolved from the repository or request, ask a focused question instead of inventing project conventions.

## Verification

Before marking a task complete:

1. Confirm the implementation meets the requested scope and preserves relevant domain rules.
2. For cost-related changes, verify calculation inputs, rounding behavior, and historical snapshots.
3. Add or update tests for meaningful business logic when a test setup exists.
4. Run relevant lint, type-check, test, and build commands available in the repository.
5. For schema changes, review migrations, constraints, and relationship consistency.
6. For UI changes, check relevant loading, empty, error, and validation states.
7. Report what changed, important design decisions, checks actually run, failures, and remaining limitations.

Never report a command as successful unless it was executed and succeeded. If a command cannot be run, state why.

## Dependencies and external services

Do not add a dependency when an existing package or project utility already covers the need. Do not add external integrations, scraping, or services without a clear need and explicit task scope.

Never place secrets, credentials, or private API keys in source control.
