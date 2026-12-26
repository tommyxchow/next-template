# AGENTS.md

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

---

Next.js 16.5 (App Router) + React 19 template. Deploys to Vercel (zero-config) or Cloudflare Workers via `@opennextjs/cloudflare`. Bun 1.5 installs packages and runs scripts, and Node >= 24 runs Next.js itself. React Compiler and typed routes are on. Deployment, setup, and the full script table live in `README.md`.

## Commands

- `bun run dev` / `bun run build` / `bun run start` — dev / build / prod server, on Node.js
- `bun run preview` / `bun run deploy` — build + run/ship on Cloudflare Workers
- `bun run check` — typecheck + lint + format check + test + build (what CI runs)
- `bun run ui:add <name>` / `bun run ui:update <name...>` — add / refresh shadcn components
- `bun run ui:diff` — report installed shadcn items against the registry

## Layout

`src/app/` pages & layouts · `src/components/` (`ui/` = shadcn) · `src/lib/` utils & constants · `src/hooks/` (aliased as `@/hooks`). Tests colocated: `*.test.ts` (unit, node), `*.test.tsx` (integration, jsdom).

## Caching (Cache Components off)

`cacheComponents` and `partialPrefetching` are off on purpose. With them on, the Cloudflare worker fails on every page that isn't a static file: Next 16.3.5 with `@opennextjs/cloudflare` 1.20.6 hung with error 1101, and Next 16.5.1 with OpenNext 1.20.20 returns 500 with "This promise was created by a request that has since ended". `next build`, `build:worker`, and `next start` all still succeed, so only a request to the worker shows it. Track [opennextjs-cloudflare#1318](https://github.com/opennextjs/opennextjs-cloudflare/pull/1318). Nothing here uses `"use cache"`, cache tags, or PPR.

Before turning them back on (both flags, since `partialPrefetching` requires `cacheComponents`), run `bun run preview` on Linux or WSL, or deploy a preview, and check that `/` returns 200 and a missing path returns 404. Turning it on also makes the `revalidate`/`dynamic`/`fetchCache` route exports build errors and keeps the previous route mounted on navigation (React `<Activity>`), so state like open dialogs survives a back-navigation.

On Cloudflare, durable cache needs the R2 binding (commented in `wrangler.jsonc` / `open-next.config.ts`); time-based and on-demand revalidation also need OpenNext's DO queue + tag cache.

## Environment

- `process.env.X` is typed globally in `src/env.d.ts` — use it directly, no validation lib.
- `SITE_URL` (in `wrangler.jsonc`, defaults to `http://localhost:3000`) feeds `metadataBase`, sitemap, and robots via `src/lib/constants.ts`. `src/env.d.ts` types it `string | undefined` on purpose: `cloudflare-env.d.ts` otherwise types it as the wrangler literal, and TS treats the `??` fallback as dead even though `bun run dev` needs it.
- Never put secrets in `wrangler.jsonc` (it's committed) — use the Cloudflare dashboard or `bunx --no-install wrangler secret put`.

## Gotchas

- **Use `bun`, never `npm`/`npx`/`yarn`**, and write `bun run <script>` in full. `bun test` and `bun build` are Bun's own test runner and bundler, not the `test` and `build` scripts, and they fail or do something else here.
- **shadcn = Base UI, not Radix.** Imports differ from older examples and most components have no `asChild`. Check `src/components/ui/` before building custom UI.
- **`form` has no Base UI port** — `shadcn add form` fails silently (it hard-depends on Radix). shadcn deprecated the `<Form>` wrapper for `<Field>` (`shadcn add field` has a Base UI port), but `Field` has no `FormField`-style auto-binding — wire each field yourself with `react-hook-form`'s `Controller` render prop (`field` spread onto the input, `fieldState.invalid`/`fieldState.error` into `Field`/`FieldError`) per `ui.shadcn.com/docs/forms/react-hook-form`.
- **`useSearchParams()` needs a `<Suspense>` boundary**, or the production build fails.
- **Never remove `tw-animate-css`** — shadcn animations depend on it. `cn` has to be 0.3.2 or newer: earlier releases treat `animate-in` as a Tailwind animation and drop it.
- **Images on Cloudflare bill per call.** Static images: pre-generate webp at build time and use plain `<img srcset>`, not `next/image`. User uploads: enable the IMAGES binding in `wrangler.jsonc` + a Cache Rule on `/_next/image*` (Edge TTL 1y), or every cache miss re-bills.
- **Package manager settings live in `bunfig.toml` and `package.json`.** `bunfig.toml` holds the three-day wait on new releases (`minimumReleaseAge`), exact versions, and the isolated linker, which keeps code from importing a package that `package.json` doesn't list. `trustedDependencies` in `package.json` is the full list of packages that may run install scripts, and setting it switches off Bun's built-in list. Keep the three-day wait; if you truly need a newer release, add `name@version` to `minimumReleaseAgeExcludes`. For an installed tool, write `bunx --no-install <tool>`: plain `bunx` downloads whatever has that name on npm when it isn't installed, and `opennextjs-cloudflare` there is a stranger's package. `bunx` also ignores the project's `bunfig.toml`, so `.mcp.json` passes `--minimum-release-age` itself.
- **Direct deps are exact (`x.y.z`).** `exact = true` in `bunfig.toml` keeps `bun add` from writing carets. Name the version when you bump (`bun add next@16.5.1`). Transitives still follow their own ranges; the lockfile and the three-day wait are that gate. Don't put `^` back.
- **Bun's version is pinned once, in `packageManager`** (`package.json`). CI and Cloudflare Workers Builds read it there, but Bun itself doesn't. If `bun -v` is older, run `bun upgrade`. Keep the `prelint` script, which stops an older Bun: before 1.5 there is no built-in linter, so `bun lint` calls our own `lint` script over and over and then exits 0 without linting.
- **Bun doesn't check `engines` and doesn't install before a script runs.** After a pull that changes `bun.lock`, run `bun install` yourself. `.nvmrc` is still needed, since CI and Workers Builds pick Node from it.
- **`error.tsx` takes `retry`, not `reset`** (stable since 16.3). `retry()` re-fetches and re-renders the boundary's children, including failed Server Components; `reset()` only clears client error state and still exists for that narrow case.
- **Next won't scaffold a root `CLAUDE.md`** while this `AGENTS.md` exists — that's why the project's own lives at `.claude/CLAUDE.md`. Deleting `AGENTS.md` makes `next dev` create both at the root.
- **TypeScript is pinned to 6.x on purpose.** TS 7.1 is out, but `typescript-eslint` still peers `<6.1.0` (8.77.0, December 2026) and throws when it finds 7.x, so `bun lint` can't load the config. Bump once `bun info typescript-eslint peerDependencies` allows 7 ([tracking issue](https://github.com/typescript-eslint/typescript-eslint/issues/10940)). The `typecheck` script is `bun check`, Bun's port of TypeScript 7.1, so it doesn't use this package, while `next build` still type checks with it. The two can disagree on an edge case. The script needs `--no-script`, or `bun check` would run our own `check` script.
- **Two other majors are held back deliberately** — don't "fix" them with `bun update --latest`. `@types/node` tracks the runtime major (`.nvmrc` = 24), so v26 would typecheck against APIs Node 24 doesn't have. `jsdom` 30 needs Node `^24.15.0`, and Bun installs it on an older Node without complaint — bump Node first, then jsdom.

## shadcn workflow

Style `base-nova` / `neutral` / Geist (`components.json`). Components install lazily — keep the style deps (`@base-ui/react`, `class-variance-authority`, `lucide-react`, `cn`, `tw-animate-css`, `shadcn`) even when none are installed. Inspect with `bunx --no-install shadcn info` (project config + CSS vars); pull a component's docs into context with `bunx --no-install shadcn docs <name>`.

1. `bun run ui:add <name>` adds, `bun run ui:update <name...>` refreshes. These run the local `shadcn` (bump it in `package.json` to upgrade), never `bunx shadcn@latest`.
2. **Never `shadcn apply` or `shadcn add --all`** — `apply` rewrites files outside `ui/` with its own style and duplicates imports; `--all` installs the entire registry.
3. `bun run ui:diff` reports every installed item against the registry in one table (`= skip (identical)` vs `~ overwrite`). Inspect anything listed `overwrite` with `bunx --no-install shadcn add <name> --diff`, and take the change only if the registry genuinely superseded yours. Two files always show `overwrite`: `src/lib/utils.ts` (our formatter writes `export { cn } from 'cn'`; the registry still has double quotes and a semicolon) and `src/hooks/use-mobile.ts` (registry still uses `useState` + setState-in-effect, which flashes and trips `react-hooks/set-state-in-effect`; ours is `useSyncExternalStore`). Don't take those unless the registry actually superseded the local version.
4. **Never `shadcn diff`** — the CLI marks it `[DEPRECATED]` and it returns false negatives, reporting "No updates found" for files that `add --diff` shows real hunks for. `add --diff` with no arguments is no help either: it opens an interactive picker over the whole registry instead of your installed items.
5. `utils` and `use-mobile` are registry _dependencies_ of other components — e.g. `bun run ui:update sidebar` rewrites `src/hooks/use-mobile.ts`. Always `bun run ui:diff` before and `git diff` after a refresh.
6. If `ui:update` skips more files than expected, `globals.css` is probably missing a theme token — shadcn silently strips classes that reference unknown `--*` vars. Check `shadcn info` for CSS vars, then regenerate a fresh reference via `shadcn init` in a scratch dir (check the current CLI flags first — historically it wanted the bare preset name, not the combined `base-nova` from `components.json`), diff `globals.css` against it, add the missing tokens, re-run.

## Conventions

- React Compiler is on — let it handle memoization. `useMemo`/`useCallback`/`memo` remain escape hatches for effect-dependency stability or refs handed to non-compiled third-party code.
- Class lists go through `cn` from the `cn` package (`@/lib/utils` re-exports it; new registry files import `cn` directly). Style from the theme tokens in `globals.css` (`bg-background`, `text-foreground`) rather than raw palette values.
- `bun run lint` runs the rules in `eslint.config.mjs`, and a warning fails it like an error does. Fix the code rather than the rule. When a rule is wrong about one line, disable it by name and say why: `// eslint-disable-next-line react/no-danger -- sanitized above`. A disable without both fails, and so does a `/* eslint some-rule: off */` comment. For placeholder rows keyed by index, write `Array.from({ length: 3 }, (_, index) => ...)`, which lint allows.
- Keep `eslint`, `typescript-eslint` and the plugins installed even though nothing calls the `eslint` command: the config imports them, and the Next.js, accessibility, Tailwind and effect rules run from those packages. `eslint-config-next` brings the `react`, `react-hooks`, `import` and `@next/next` plugins, so don't add those separately, and keep it on the same version as `next`.
- Your own components go in `src/components/`, not `src/components/ui/`, where the rules that shadcn's own code breaks are off.
- Lint can't see an export that nothing imports, a `'use client'` on a component that doesn't need it, or `items.push()` on state. Check for those yourself.
- `bun fmt` formats, using the options in `.prettierrc.json`. The two plugins listed there (import sorting and Tailwind class order) are built into Bun and not installed, so an editor that runs Prettier itself can't load them.
- `tw-animate-css` powers shadcn's animations; `motion` (import from `motion/react`) is installed for orchestration, gesture/interrupt control, and shared-element transitions. Reach for CSS first — Tailwind covers `starting:` + `transition-discrete`, view transitions, and scroll-driven animations.
- Default picks when a need comes up and nothing is installed for it: TanStack Query for client-side server state, nuqs for URL state, sonner for toasts.
