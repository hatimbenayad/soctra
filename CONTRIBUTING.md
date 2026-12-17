# Contributing to Soctra (GitFlow)

Soctra follows **GitFlow** so `main` stays production-ready and `develop` is the default integration branch.

## Branching Model

- **`main`** — Protected production branch. Only receives merges from `release/*` and `hotfix/*`.
- **`develop`** — Default branch. All day-to-day work integrates here.
- **Working branches** (always branch from `develop`, except `hotfix/*` from `main`):
  - `feat/<short-name>` — New features
  - `bugfix/<short-name>` — Bug fixes targeting `develop`
  - `release/v<x.y.z>` — Release preparation (version bump, changelog)
  - `hotfix/<short-name>` — Urgent fixes branched from `main` (merged back to both `main` and `develop`)
  - `chore/<short-name>` / `docs/<short-name>` — Maintenance or documentation

> Direct pushes to `main` and `develop` are blocked for contributors. Branches not matching the prefixes above are rejected.

## Workflow

1. Create a branch from `develop`:
   ```bash
   git checkout develop
   git pull origin develop
   git checkout -b feat/my-change
   ```
2. Follow SDD: update or add a spec in `/specs/` first, write tests in `/tests/`, then implement.
3. Run the test suite locally:
   ```bash
   pytest -v
   ```
4. Push your branch and open a Pull Request targeting `develop`.
