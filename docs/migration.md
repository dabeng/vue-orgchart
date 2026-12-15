# Migration To Vue 3

**8.x → 9.0.0:** Keep the existing Vue 3 imports, props, `v-model`, ref methods and slots. The default card and paper styles have changed; recheck CSS overrides, especially `--oc-row-height` (now a 20px text row). Graph detection is automatic; pass `data-format="tree"` if a tree record without an ID happens to contain `nodes` and `edges` metadata. Keyboard roving and sibling sorting are opt-in. The [v9 guide](./README.md#multi-parent-graphs-and-v9-controls) shows graph data and relationship queries.

Version 8.0.0 introduced the Vue 3 rewrite. It requires Vue 3.5 or later within Vue 3. Vite replaces Vue CLI for development, and the package ships ESM, CommonJS, CSS, and TypeScript declarations instead of a single UMD bundle.

## From The Old Vue Component

The Vue 3 package uses the new npm name `@dabeng/vue-orgchart`. If you use `vue-organization-chart`, replace that dependency and use `import OrgChart from '@dabeng/vue-orgchart'` and `import '@dabeng/vue-orgchart/style.css'`. Keep local component registration, `:datasource` and `@node-click`. Replace Vue 2 `slot-scope` with `#default="{ nodeData }"` or `#node`. Use `createApp` and `app.use`, not `new Vue`/`Vue.use`. `OrganizationChartContainer.vue` remains an internal compatibility entry, but package exports are the supported import surface.

Use `data` or `v-model:data` for new code. The model clones inputs; editing will not mutate the object you supplied. Save `getHierarchy(true)`/`getFlatDatasource()`. Both `v-model:data` and `v-model:datasource` emit after structural mutations.

## From Native OrgChart

Replace `new OrgChart({chartContainer, data, ...options})` with `<OrgChart ref="chart" :data="data" v-bind="options" />`. Vue creates and destroys the host; no selector, constructor call or manually installed document events are needed. Use the [Vue method reference](./README.md#methods) for the available methods and their Vue signatures. Where methods take a node reference, IDs are less fragile across Vue updates than DOM elements.

Default `nodeContent` is `title` to preserve old Vue behavior; native OrgChart uses no content by default. Set `node-content=""` to match that. `nodeTemplate` accepts VNodes in addition to trusted HTML. Prefer slots over imperatively inserting markup. `createNode` receives an element only after mounting, without eager navigation controls; it should be idempotent if the callback changes. Custom rendering changes are reactive instead of rebuilding an entire DOM tree.

Options are props; imperative `setOptions` is retained as an override. Validation happens before replacing a valid chart. Layout changes retain data/selection/viewport/expansion; replacing source data resets structure/loads. Call `await nextTick()` before DOM queries after insertion. Query methods include loaded hidden descendants, and data exports preserve them.

Family shared controls use the member owning descendants; related-node queries still refer to the selected member. Editing/dragging a member never moves its surrounding spouse group. Flat family conversion is explicit via `flatToFamily`, rather than interpreting all rows containing `family_id` as families.

The original DOM-mutating implementation and the Vue component do not share private methods or DOM nesting. Public behavior is ported; private hierarchy selectors/table markup must be replaced with the exposed queries or `data-node-key`, `data-parent` and `data-level` attributes. DOM events remain available for visibility, drop and export errors, but use Vue events where possible.

## Dependency Compatibility

Dependencies were resolved from npm's latest stable tags and pinned by the lockfile. TypeScript 7 cannot satisfy typescript-eslint's supported `<6.1` peer range, so the latest compatible TypeScript 6.0 line is used. `@lucide/vue` replaces deprecated `lucide-vue-next`. `d3-flextree` performs variable-size sibling packing; OpenLayers is a demo-only development dependency. Export libraries are runtime dynamic imports. No jQuery, Font Awesome or polyfill script is required.

## Operational Limits

The demo uses hash routing and repository-local images/fixtures. Serve `demo-dist/index.html` with a static HTTP server; URLs are `/#/example-name`. Historical `/demo/example-name.html` URLs are understood by the dev app when the server provides SPA fallback, but production hash URLs are canonical. Use a modern browser with ResizeObserver, Pointer Events, structuredClone and inert support. IE and Vue 2 are not supported.

10,000 data nodes are supported; the demo starts at depth 2 and expand-all renders everything. There is no device-independent 500ms promise. Image export of huge layouts is limited by canvas memory and PDF maximum sizes. The geographic layer is a schematic local dataset, not authoritative geographic information.
