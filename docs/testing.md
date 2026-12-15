# Testing And Release Gates

```sh
npm ci
npx playwright install chromium
npm run check
```

On Linux CI, install the browser's system dependencies with `npx playwright install --with-deps chromium`. The CI workflow uses Node 24 and uploads coverage/browser reports even after a failure. Playwright starts its own Vite server on an OS-assigned port and captures the URL from stdout; it never reuses a server from another checkout.

## Focused Checks

| Suite | Responsibilities |
| --- | --- |
| `test/tree.test.ts` | Copying reactive data, flat/UL/family normalization, invalid IDs/parents/cycles, atomic edits, move/remove and snapshot roundtrips |
| `test/layout.test.ts` | Four orientations, nonoverlap, measured sizes, family links, hybrid precedence, compact callbacks, offsets and 10,000 nodes |
| `test/useChart.test.ts` | Owned data, configuration, visibility, scale and lifecycle |
| `test/component.test.ts` | Escaped templates, slots/VNodes/callbacks, default props, loaded relations, keyboard controls, editing, navigation and shared family controls |
| `test/navigation.test.ts` | Pointer capture, pan, pinch, drag alias/criteria, touch-hold cleanup, minimap, centering and v-model echoes |
| `test/export.test.ts` | PNG encoding/object URL cleanup, PDF logical dimensions, capture clone, asynchronous busy/error/disposal behavior |
| `test/v9.test.ts` | Graph validation, rank and shared-report reachability, content updates, ordering, cancelation and roving keyboard controls |
| `test/demos.test.ts` | Exact v9 catalogue and valid data, options and compilable Vue source for all 58 scenarios |
| `test/e2e/demos.spec.ts` | Desktop/mobile gallery, node expand/collapse, relation animation in all four directions, image rendering, no runtime errors/page overflow, JSON editing, drag/drop, remote loads, PNG/PDF downloads and nonblank map canvas |
| `test/e2e/family.spec.ts` | Both spouses' shared controls, all directions and family variants, household restoration, repeated nested operations, focus, removal and reduced-motion cleanup |

The demo matrix uses pointer and keyboard actions on the node controls and checks settled visibility and `aria-expanded`. It covers children, parents and both sibling controls, including initially collapsed, on-demand, compact, vertical, hybrid and family branches. The 10,000-node demo checks the initial full render, horizontal branches, vertical leaf columns, connectors and initialization timings.

Examples:

```sh
npm test -- test/tree.test.ts
npm test -- test/component.test.ts test/export.test.ts
npm run test:e2e -- --grep 'demo:'
npm run test:e2e -- --project=desktop-chromium --grep family
npm run test:e2e -- --project=mobile-chromium
npm run test:coverage
```

Unit tests use jsdom and mocked export adapters. Browser tests use actual layout, ResizeObserver, canvas rendering, image decoding and downloads. No fixed sleeps are used for browser expansion tests. Desktop HTML drag is skipped for the mobile project; pointer/touch behavior has separate tests. The screenshot/trace from a failing E2E test appears in `test-results/`; HTML report is in `playwright-report/`.

## Build Verification

`npm run build` outputs the demo application to `demo-dist/`. `npm run build-component` outputs `dist/vue-orgchart.js`, `dist/vue-orgchart.cjs`, `dist/vue-orgchart.css` and declarations. Vue stays external, export libraries stay as dynamic imports, and demo-only OpenLayers code is not included in the library. `npm pack --dry-run` should list only distribution and package documentation/license files.

The gate runs lint, typecheck, unit coverage, both builds, `npm run test:package` and browser tests. The package check extracts a real archive and tests ESM, CommonJS, CSS and TypeScript imports against its public entry points. A normal `npm pack` rebuilds the library via `prepack`. Cross-browser Firefox/WebKit and device-specific performance are not currently release gates.

## Publishing To npm

`@dabeng/vue-orgchart` is a separate npm package from `vue-organization-chart` and does not inherit its Trusted Publisher. If the scoped package does not exist yet, sign in to npm with access to the `@dabeng` scope, install the Playwright browser as above, and publish its initial version locally:

```sh
npm run check
npm publish --access public
```

In the npm settings for `@dabeng/vue-orgchart`, add a GitHub Actions Trusted Publisher for owner `dabeng`, repository `vue-orgchart`, and workflow filename `publish.yaml`. Leave the environment field empty and allow direct `npm publish`. The workflow uses OIDC and does not need an npm token secret.

For subsequent releases, run `npm version patch` (or `minor` or `major`) on a clean worktree to update the package and lockfile, commit them, and create the matching tag. Push the release commit and then the new tag. For example, starting from `9.0.0`:

```sh
npm version patch
git push origin HEAD
git push origin v9.0.1
```

The tag must be `v` followed by the exact stable version in `package.json`. The CI workflow runs the same checks on branch pushes, pull requests, and release tags. Only a matching release tag that passes those checks publishes the resulting archive to npm with provenance.
