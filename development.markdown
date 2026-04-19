# Development Commands

This is a quick command reference for this repository. Run commands from the
repo root unless a section says otherwise.

## Development Server

| Command                                                     | Purpose                                                                                        |
|-------------------------------------------------------------|------------------------------------------------------------------------------------------------|
| `./scripts/develop.sh`                                      | Start Coder in development mode. Use this instead of manually building and running the server. |
| `./scripts/develop.sh [flags...] [-- extra server args...]` | Start dev mode with extra flags forwarded to the dev orchestrator or server.                   |

Current local dev URLs after startup:

| URL                     | Purpose                                               |
|-------------------------|-------------------------------------------------------|
| `http://127.0.0.1:3000` | Coder web UI served by the backend.                   |
| `http://localhost:8080` | Vite frontend dev server.                             |
| `http://127.0.0.1:2114` | Prometheus metrics endpoint when dev mode enables it. |

Default users created by the dev script:

| User               | Username | Password              | Role              |
|--------------------|----------|-----------------------|-------------------|
| `admin@coder.com`  | `admin`  | `SomeSecurePassword!` | Owner/admin user. |
| `member@coder.com` | `member` | `SomeSecurePassword!` | Regular user.     |

Override the default password for newly created dev users:

```sh
./scripts/develop.sh --password 'YourSecurePassword123!'
```

or:

```sh
CODER_DEV_ADMIN_PASSWORD='YourSecurePassword123!' ./scripts/develop.sh
```

The password override only applies when the local dev users are first created.
If `.coderv2/postgres` already exists, reset the local dev database before
changing the bootstrap password:

```sh
rm -rf .coderv2/postgres
CODER_DEV_ADMIN_PASSWORD='YourSecurePassword123!' ./scripts/develop.sh
```

## Core Make Commands

| Command                                   | Purpose                                                                         |
|-------------------------------------------|---------------------------------------------------------------------------------|
| `make build`                              | Build fat binaries, including the server.                                       |
| `make build-slim`                         | Build slim binaries.                                                            |
| `make build/coder_linux_amd64`            | Build the Linux amd64 fat binary.                                               |
| `make build/coder_windows_amd64.exe`      | Build the Windows amd64 fat binary.                                             |
| `make build/coder-slim_linux_amd64`       | Build the Linux amd64 slim binary.                                              |
| `make build/coder-slim_windows_amd64.exe` | Build the Windows amd64 slim binary.                                            |
| `make test`                               | Run the full Go test suite.                                                     |
| `make test RUN=TestName`                  | Run tests matching a specific Go test name.                                     |
| `make test-race`                          | Run Go tests with the race detector.                                            |
| `make test-e2e`                           | Run end-to-end tests.                                                           |
| `make lint`                               | Run all linters. Run after code changes.                                        |
| `make gen`                                | Generate code, database queries, mocks, docs inputs, and other generated files. |
| `make fmt`                                | Format Go, TypeScript, Terraform, shell, Biome, and Markdown files.             |
| `make clean`                              | Clean build artifacts.                                                          |
| `make pre-commit`                         | Run fast CI checks used by the pre-commit hook.                                 |
| `make pre-commit-light`                   | Run lightweight pre-commit checks for lightweight changes.                      |
| `make pre-push`                           | Run heavier pre-push checks.                                                    |
| `make MAKE_TIMED=1 test`                  | Run a Make target with timing output.                                           |

## Fork Version

This branch appends an hsulab fork suffix to the upstream-derived Coder
version. For example, a dev build like:

```text
2.0.0-devel+02f7a4a0f
```

becomes:

```text
2.0.0-devel+02f7a4a0f.hsulab
```

Override the suffix when building:

```sh
CODER_FORK_VERSION='hsulab.1' ./scripts/develop.sh
```

Disable the fork suffix for one command:

```sh
CODER_FORK_VERSION='' ./scripts/develop.sh
```

## Docs Commands

| Command                | Purpose                           |
|------------------------|-----------------------------------|
| `pnpm run format-docs` | Format Markdown tables in docs.   |
| `pnpm run lint-docs`   | Lint and fix Markdown files.      |
| `pnpm run storybook`   | Run Storybook from the repo root. |
| `make fmt/markdown`    | Format Markdown through Make.     |
| `make lint/markdown`   | Lint Markdown through Make.       |

## Frontend Commands

Run these from `site/`.

| Command                                                 | Purpose                                                 |
|---------------------------------------------------------|---------------------------------------------------------|
| `pnpm dev`                                              | Start the Vite development server.                      |
| `pnpm build`                                            | Build the frontend for production.                      |
| `pnpm check`                                            | Run Biome checks with warnings treated as errors.       |
| `pnpm check:fix`                                        | Run Biome checks and auto-fix where possible.           |
| `pnpm check:all`                                        | Run frontend checks and unit tests.                     |
| `pnpm format`                                           | Format frontend code with Biome.                        |
| `pnpm format:check`                                     | Check frontend formatting without writing changes.      |
| `pnpm lint`                                             | Run the full frontend lint suite.                       |
| `pnpm lint:fix`                                         | Auto-fix frontend lint issues where possible.           |
| `pnpm lint:check`                                       | Run Biome lint checks.                                  |
| `pnpm lint:types`                                       | Run TypeScript type checks.                             |
| `pnpm lint:circular-deps`                               | Check frontend circular dependencies.                   |
| `pnpm lint:compiler`                                    | Run React compiler checks.                              |
| `pnpm lint:knip`                                        | Run Knip.                                               |
| `pnpm test`                                             | Run frontend unit tests.                                |
| `pnpm test -- path/to/specific.test.ts`                 | Run one frontend test file.                             |
| `pnpm test:watch`                                       | Run frontend unit tests in watch mode.                  |
| `pnpm test:ci`                                          | Run frontend unit tests for CI.                         |
| `pnpm storybook --no-open`                              | Start Storybook without opening a browser.              |
| `pnpm storybook:build`                                  | Build Storybook.                                        |
| `pnpm storybook:ci`                                     | Build Storybook in test mode.                           |
| `pnpm test:storybook`                                   | Run Storybook interaction tests.                        |
| `pnpm test:storybook src/path/to/component.stories.tsx` | Run one Storybook story test file.                      |
| `pnpm playwright:install`                               | Install Playwright Chromium with dependencies.          |
| `pnpm playwright:test`                                  | Run Playwright e2e tests. Some tests require a license. |
| `pnpm playwright:test-ui`                               | Run Playwright e2e tests with the UI.                   |
| `pnpm gen:provisioner`                                  | Generate provisioner e2e TypeScript from protobuf.      |
| `pnpm stats`                                            | Build frontend stats and serve them on port 8081.       |
| `pnpm update-emojis`                                    | Update bundled emoji assets.                            |
| `pnpm chromatic`                                        | Run Chromatic.                                          |

Equivalent root form for frontend commands:

```sh
pnpm run -C site/ <script>
```

## Database Commands

| Command                                                             | Purpose                                                     |
|---------------------------------------------------------------------|-------------------------------------------------------------|
| `./coderd/database/migrations/create_migration.sh "migration name"` | Create paired migration files.                              |
| `./coderd/database/migrations/fix_migration_numbers.sh`             | Renumber migrations to avoid conflicts.                     |
| `./coderd/database/migrations/create_fixture.sh "fixture name"`     | Create migration test fixtures.                             |
| `make gen`                                                          | Regenerate database code after query or schema changes.     |
| `make lint`                                                         | Verify generated code, audit table entries, and lint rules. |
| `go test ./coderd/database/... -run TestSpecificFunction`           | Run a specific database test.                               |

Required database workflow:

1. Modify SQL in `coderd/database/queries/*.sql` or migrations in
   `coderd/database/migrations/`.
2. Run `make gen`.
3. If audit errors appear, update `enterprise/audit/table.go`.
4. Run `make gen` again.
5. Run `make lint`.

## Go Test and Debug Commands

| Command                                      | Purpose                                           |
|----------------------------------------------|---------------------------------------------------|
| `go test -v ./path/to/package -run TestName` | Run one Go test with verbose output.              |
| `go test -race ./...`                        | Run all Go tests with the race detector directly. |
| `go test -bench=. -benchmem ./package/path`  | Run Go benchmarks with allocation stats.          |
| `go test -skip Pattern ./path/to/package`    | Skip tests matching a pattern.                    |

## OAuth2 Test Scripts

Located in `scripts/oauth2/`.

| Command                                | Purpose                                   |
|----------------------------------------|-------------------------------------------|
| `./scripts/oauth2/test-mcp-oauth2.sh`  | Run the full automated OAuth2 test suite. |
| `./scripts/oauth2/test-manual-flow.sh` | Run manual browser testing flow.          |
| `./scripts/oauth2/setup-test-app.sh`   | Create a test OAuth2 app.                 |
| `./scripts/oauth2/cleanup-test-app.sh` | Remove a test OAuth2 app.                 |
| `./scripts/oauth2/generate-pkce.sh`    | Generate PKCE parameters.                 |

## Git Workflow Commands

| Command                       | Purpose                                                     |
|-------------------------------|-------------------------------------------------------------|
| `git status --short --branch` | Check branch and worktree status.                           |
| `git pull`                    | Update the current branch before starting new feature work. |
| `git fetch origin`            | Fetch remote refs.                                          |
| `git checkout branch-name`    | Check out an existing PR branch.                            |
| `git pull origin branch-name` | Pull the latest commits for a PR branch.                    |
| `git diff`                    | Review unstaged changes.                                    |
| `git add -u && git commit`    | Stage tracked changes and commit.                           |
| `git push`                    | Push the current branch.                                    |

Hook setup is mandatory in this repo:

```sh
git config core.hooksPath scripts/githooks
```

Do not bypass hooks with `--no-verify`. Do not use force push unless explicitly
requested.

## LSP Navigation Commands

These are agent/tool commands, not shell commands.

| Command                                                                    | Purpose                                  |
|----------------------------------------------------------------------------|------------------------------------------|
| `mcp__go-language-server__definition symbolName`                           | Find a Go symbol definition.             |
| `mcp__go-language-server__references symbolName`                           | Find Go symbol references.               |
| `mcp__go-language-server__diagnostics filePath`                            | Check Go diagnostics for a file.         |
| `mcp__go-language-server__hover filePath line col`                         | Get Go type information.                 |
| `mcp__go-language-server__rename_symbol filePath line col newName`         | Rename a Go symbol.                      |
| `mcp__typescript-language-server__definition symbolName`                   | Find a TypeScript symbol definition.     |
| `mcp__typescript-language-server__references symbolName`                   | Find TypeScript symbol references.       |
| `mcp__typescript-language-server__diagnostics filePath`                    | Check TypeScript diagnostics for a file. |
| `mcp__typescript-language-server__hover filePath line col`                 | Get TypeScript type information.         |
| `mcp__typescript-language-server__rename_symbol filePath line col newName` | Rename a TypeScript symbol.              |

## Troubleshooting Commands

| Command                               | Purpose                                                                |
|---------------------------------------|------------------------------------------------------------------------|
| `make lint`                           | Run all linters.                                                       |
| `make gen`                            | Regenerate generated code and database artifacts.                      |
| `make clean`                          | Clean build artifacts.                                                 |
| `curl -fsS -I http://127.0.0.1:3000/` | Check whether the local backend is responding.                         |
| `find .coderv2 -maxdepth 2 -type f`   | Inspect local dev config files.                                        |
| `rm -rf .coderv2/postgres`            | Reset the local embedded PostgreSQL data. This deletes local dev data. |
