# ADR 0001: Stack and versions

Status: accepted, 2026-12-20

| Part | Choice | Why |
|---|---|---|
| Java | 21 LTS (Temurin 21.0.13.1, user-local in `~/.jdks`) | Baseline named in the specification. The system JDK 17 is untouched. |
| Backend | Spring Boot 4.2.1, Maven Wrapper 3.10.2 | Current stable line; all other backend versions come from its BOM. |
| API docs | springdoc 3.3.0 | Release line for Spring Boot 4. |
| Database | PostgreSQL 17 (alpine image), Flyway | Supported release. Hibernate only validates the schema. |
| Frontend | Angular 22.3, TypeScript 6.0 | TypeScript 7 exists, but the Angular 22 compiler requires `>=6.0 <6.1`. |
| Styling | Tailwind CSS 4.3 on top of CSS variables | Tokens live in CSS, see `DESIGN.md`. |
| 3D | Three.js 0.187 (MIT), GSAP 3.15 | See ADR 0003. |

npm packages are installed with `--ignore-scripts`, so no third-party install script runs on the machine.
