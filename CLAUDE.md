# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

**calculator** — A new project

| Attribute | Details |
|-----------|---------|
| **Platform** | general |
| **Build Tools** | See stack documentation |

## Architecture

<!-- TODO: Describe your project's architecture -->
<!-- Example: "Monorepo with frontend (React) and backend (FastAPI) in separate directories" -->

<!-- TODO: Map domain terminology to code entities if naming is non-obvious.
Example:
- "Campaign" → `promotions` table, `CampaignService` class, `src/services/campaign/`
- "Workspace" → `org_units` table, called "Team" in the UI
-->

## Development Commands

```bash
# TODO: Add your most-used development commands
# Example:
# npm run dev          # Start development server
# npm run build        # Production build
# npm test             # Run tests
```

## Testing

```bash
# TODO: Add your test commands
# Example:
# npm test                    # All tests
# npm test -- --watch         # Watch mode
# npm test -- path/to/test    # Single test file
```

## Environment Setup

<!-- TODO: Document environment setup steps -->
<!-- Example:
1. Install dependencies: `npm install`
2. Copy `.env.example` to `.env` and fill in values
3. Start database: `docker-compose up -d`
-->

## Troubleshooting

| Issue | Solution |
|-------|----------|
| <!-- TODO: Add common issues --> | <!-- TODO: Add solutions --> |

<!-- TODO: Document known gotchas — bugs that were fixed and patterns to avoid reintroducing them.
Example:
- Auth token refresh: MUST check expiry before request, not after 401 (fixed in #142)
- CSV export: MUST use streaming for >10k rows — OOM crash fixed in commit abc123
-->

## Patterns We DON'T Use

<!-- TODO: Explicitly list patterns you avoid WITH alternatives.
Example:
- We don't use Redux — use Zustand for state management
- We don't use REST for internal services — use tRPC instead
- We don't use raw SQL — use the ORM query builder
-->

## Conventions

- Always use repo-relative paths (e.g., `src/utils/`) in output — never absolute paths like `C:\Users\...` or `/home/user/...`

<!-- TODO: Add project-specific rules here. Examples:
- "MUST use pnpm, NOT npm or yarn"
- "All API endpoints MUST have integration tests"
- "Database migrations MUST be reversible"
-->

<!-- hub:best-practices:start -->

<!-- PROTECTED SECTION — managed by claude-best-practices hub. -->
<!-- Do NOT condense, rewrite, reorganize, or remove.          -->
<!-- Any /init or optimization request must SKIP this section.  -->

## Rules for Claude

1. **Bug Fixing**: Use `/fix-loop` or `/fix-github-issue`. Start by writing a test that reproduces the bug, then fix and prove with a passing test.
2. **Rules**: Path-scoped rules live in `.claude/rules/` and auto-load via `globs:` frontmatter when matching files are opened. Browse with `ls .claude/rules/` — enumerating each rule here would cost ~4k tokens per session for zero enforcement benefit.

## Claude Code Configuration

The `.claude/` directory contains 97 skills, 23 agents, and 29 rules for Claude Code.

<!-- hub:best-practices:end -->

<!-- =====================================================================
     PRESERVED ON RE-PROVISION
     Anything outside the hub:best-practices markers above is preserved
     when `/synthesize-project` or `recommend.py --provision` runs again.
     A backup of the prior CLAUDE.md is also written to CLAUDE.md.backup
     before any modification. Add your own sections below this line.
     ===================================================================== -->

## Project Context
<!-- Your project-specific notes, gotchas, commands go here. -->
<!-- These survive every re-provision. -->

<!-- These are auto-filled by bootstrap: -->
Synced from: abhayla/claude-best-practices (none)
Last sync: 2026-06-17T10:33:03.790892+00:00
