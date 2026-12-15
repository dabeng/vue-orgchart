# Demo Catalogue

Open the [live demo](https://dabeng.github.io/vue-orgchart/).

Run `npm ci` and `npm run dev`. Append `/#/ID` to the URL printed by Vite. All 58 OrgChart v9.0.0 demo pages have a Vue scenario. Use **Theme** to switch palettes without resetting the chart.

The demo application lives in [src/demo](../src/demo/), separate from the published chart library in [src/components](../src/components/):

- [main.js](../src/demo/main.js), [App.vue](../src/demo/App.vue), and [app.css](../src/demo/app.css) provide the demo entry, shared workbench, and styles.
- [demos.ts](../src/demo/demos.ts) defines the route catalogue, datasets, and chart options.
- [demo-source.ts](../src/demo/demo-source.ts) generates copyable examples. It shares [demo-highlights.ts](../src/demo/demo-highlights.ts), [compact.css](../src/demo/compact.css), and [GeoMap.vue](../src/demo/GeoMap.vue) with the live demos.

| Original page / route ID | Vue scenario |
| --- | --- |
| `multi-parent` | Edit graph JSON; pan, filter or export visible reporting lines |
| `matrix-reporting` | Select a card to inspect functional and project responsibilities |
| `layered-layout` | Long and short routes between the same ranks, keyboard highlighting |
| `global-reporting` | Switch between regional tree and functional matrix |
| `reorg-timeline` | Change the effective date during a manager handover |
| `service-coverage` | Reverse service/team projections or remove backup edges |
| `joint-ventures` | Trace and sum indirect ownership interests |
| `bicycle-parts` | Multiply per-assembly quantities and aggregate repeated SKUs |
| `keyboard-navigation` | One tab stop, arrows between relatives, Enter/Space expansion |
| `sort-siblings` | Edge vs center drops and flat export order |
| `insert-siblings` | Insert ordered batches before or after an anchor |
| `update-node` | Patch card fields in place and save the complete JSON |
| `local-datasource` | Nested JSON |
| `flat-datasource` | Unordered parent_id records |
| `ul-datasource` | HTMLUListElement normalization |
| `ajax-datasource` | Local fetch fixture, error/abort handling |
| `ondemand-loading-data` | Cancellable child loads and ancestor insertion |
| `reload-data` | Reload button and JSON source replacement |
| `bottom2top` | b2t direction |
| `left2right` | l2r direction |
| `right2left` | r2l direction |
| `vertical-level` | verticalLevel 2 |
| `data-prop-hybrid` | One hybrid branch |
| `data-prop-compact` | Native two- and three-column branch grids, including nested and callback-selected branches |
| `level-offset` | Visual depth offset |
| `nodes-of-different-widths` | 230px / 130px children |
| `responsive-design` | Original 17-node tree; vertical branches at viewport widths up to 576px, horizontal hierarchy above that |
| `10000-nodes` | All 10,000 nodes rendered on load: 99 branches with 100 vertically stacked leaves each, with console timings |
| `pan-zoom` | Background pointer pan and wheel zoom |
| `minimap` | Preview drag/click/wheel/keyboard |
| `toggle-sibs-resp` | Independent left/right controls |
| `default-collapsed` | Collapsed branch |
| `expand-to-given-depth` | Numeric depth input |
| `center-on-selected-node` | Selection centers node |
| `filter-node` | Keyword/path filtering |
| `report-path` | Draw and clear the reporting chain on the chart |
| `get-related-nodes` | Highlight parent, children and siblings with a matching legend |
| `edit-chart` | Add a parent or batch-add children and siblings; remove or move nodes |
| `edit-hybrid-chart` | Same batch editing with vertical branches |
| `drag-drop` | Drag criteria and cycle prevention |
| `drag-drop-hybrid-chart` | Drag with vertical branches |
| `get-hierarchy` | Export hierarchy button opens nested JSON output |
| `get-flat-datasource` | Export flat datasource button opens flat JSON records |
| `color-coded` | Branch classes and CSS palette |
| `option-createNode` | DOM callback adds ID tags |
| `custom-template` | Vue VNode template with portraits/mail links |
| `custom-icons` | External-style icon class customization |
| `export-chart` | Real PNG download |
| `export-chart-pdf` | Real PDF download |
| `export-chart-with-pictures` | Local CORS-safe portrait export |
| `family-tree` | Original grouped family fixture |
| `family-tree-with-flat-datasource` | family_id rows roundtrip |
| `familytree-custom-properties` | Gender and outsider tags |
| `integrate-map` | OpenLayers selection/camera, local continent layer |
| `options-compact-drag` | Callback compact + drag + minimap |
| `options-export-navigation` | Export + pan/zoom/minimap |
| `options-horizontal-template` | Horizontal VNode template |
| `options-hybrid-navigation` | Vertical + navigation/minimap |

Family and export portraits are copied from the original repository into `public/avatar/`. JSON fixtures and schematic map geometry live in `public/data/`. There are no third-party image/tile requests. Use hash routes when serving `demo-dist/`; historical native `.html` paths require the server's SPA fallback. Test commands and limitations are described in [Testing](../docs/testing.md).

## GitHub Pages Deployment

With dependencies installed and Git push access to `origin`, run:

```sh
npm run deploy:demo
```

This builds the current working tree and pushes only the generated site to `origin/gh-pages`. It does not change the current branch or publish to npm. After the first push creates `gh-pages`, set **Settings > Pages** to **Deploy from a branch > gh-pages > / (root)** once. Subsequent deployments use the same command.
