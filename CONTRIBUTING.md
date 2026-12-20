# Contributing

This is a solo project with AI assistance. Reviews are self-reviews and are never presented as independent approval.

1. `main` always builds and passes. Work happens on `feat/…`, `fix/…`, `test/…` or `chore/…` branches from current `main`.
2. Commits follow [Conventional Commits](https://www.conventionalcommits.org): `feat(verification): ingest JUnit reports`.
   One commit is one coherent change, with its tests.
3. Every branch becomes a pull request that links its issue and lists the checks that really ran.
4. Merge with a merge commit once the hosted checks are green. No force pushes, no skipped checks.
5. Tags mark finished, verified scope. History is never rewritten.

The commands are in [CLAUDE.md](CLAUDE.md), the design rules in [DESIGN.md](DESIGN.md).
