![Vue OrgChart](../cover.png)

# Vue OrgChart [![License: MIT](https://img.shields.io/badge/license-MIT-blue)](../LICENSE) [![npm version](https://img.shields.io/npm/v/@dabeng/vue-orgchart)](https://www.npmjs.com/package/@dabeng/vue-orgchart)

[简体中文](./README.zh-cn.md) | [English](./README.md)

適用於 Vue 3 的組織結構圖與家譜元件，基於 [OrgChart](https://github.com/dabeng/OrgChart) 的圖表行為，不依賴 jQuery 或 Vue 2。

### 9.0：多主管關係圖

同一張卡片可連結多位主管。`dataFormat` 預設為 `auto`：含有 `nodes` 與 `edges`、但沒有樹節點 ID 或 `children` 的物件會被辨識為圖。也可指定 `tree` 或 `graph`。節點 ID 不可重複，邊的兩端都必須存在；重複的邊或循環會擲出錯誤。

```vue
<template>
  <OrgChart :data="{ nodes: [{ id: 1, name: '工程部' }, { id: 2, name: '專案組' }, { id: 3, name: '林' }], edges: [{ from: 1, to: 3 }, { from: 2, to: 3, kind: 'project' }] }"
    :edge-types="{ project: { label: '專案管理', lineStyle: 'dashed' } }" keyboard-navigation data-oc-theme="blue" />
</template>
```

`edgeTypes` 可設定圖例和實線／虛線。收合一位主管時，仍可從其他主管連到的部屬會保留。圖僅支援由上而下的配置，不支援樹狀結構編輯、拖曳、緊湊或垂直配置。請替換資料或呼叫 `init({ data })`；圖模式的 `getHierarchy()` 與 `getFlatDatasource()` 會回傳提示字串。原有的預設插槽與 `node` 插槽均可沿用。

開啟 `keyboardNavigation` 後，Tab 進出卡片區，上／下移到可見主管／部屬，左／右移到同層相鄰卡片，Enter 或空白鍵展開／收合。關閉時保留原有選取行為。以 `data-oc-theme` 切換綠色（預設）、紅色 `red` 或藍色 `blue`，不必重建圖表。範例目錄現有 58 項。

#### getGraph()

回傳含所有節點與邊的獨立副本，包含已隱藏的資料。僅適用於圖。

#### getEdges(filter = {})

可組合 `from`、`to`、`kind` 篩選條件，依輸入順序回傳邊的副本。

#### getParents(node)

回傳所有直接主管的元素。多主管節點的 `getParent()` 會回傳 `null`。

#### updateNode(id, patch)

就地更新顯示欄位與自訂欄位，回傳原卡片；找不到則回傳 `null`。不能修改 ID、階層、配置等結構欄位，亦不會改變收合狀態。

Vue 完成非空更新的渲染後，卡片會發出可向上傳遞的 DOM 事件 `update.orgchart`。`event.detail.node` 是原卡片，`event.detail.data` 是更新後的資料。

**其他版本:** [原生 TypeScript](https://github.com/dabeng/OrgChart) · [原生 JavaScript](https://github.com/dabeng/orgchartjs) · [Web Components](https://github.com/dabeng/webcomponents-orgchart) · [Angular](https://github.com/dabeng/angular-orgchart) · [React](https://github.com/dabeng/react-orgchart)

## 寫在前面的話

[jOrgChart](https://github.com/wesnolte/jOrgChart) 用巢狀表格繪製階層，[OrgChart](https://github.com/dabeng/OrgChart) 延續這個想法，改用巢狀清單與原生 DOM。Vue 版以響應式屬性、作用域插槽與事件重新實作這些圖表行為，不載入原版執行環境。原版設計與範例頭像來自 OrgChart，請參閱 [MIT 授權條款](../LICENSE)。

## 功能特性

- 支援巢狀 JSON、無序的 `parent_id` 紀錄、HTML 清單與依家庭分組的家譜。
- 支援四種方向、混合或緊湊版面、可變節點尺寸與階層偏移。
- 可展開或收合已載入的父節點、子節點與同層節點；支援平移、縮放、小地圖與鍵盤導覽。
- 收合分支後，即使版面變動讓按鈕移出滑鼠指標所在的位置，按鈕仍會保留鍵盤焦點；按 Enter 或空白鍵即可再次展開。
- 在觸控螢幕上，輕點卡片即可顯示控制按鈕，不需要滑鼠停留。
- 支援響應式屬性、`v-model:data`、按需載入、編輯、拖放與階層或扁平快照。
- 可透過 Vue 插槽自訂節點，透過 CSS 變數與圖示設定調整外觀。
- 支援 PNG/PDF 匯出、觸控操作與減少動態效果偏好。

## 安裝

需要 **Vue 3.5 或更新的 Vue 3 版本**。作用域套件在 npm 可用後，執行下列指令，並依「使用」章節的範例匯入樣式。

```sh
npm install @dabeng/vue-orgchart
```

npm 尚未提供所需版本時，在本儲存庫執行 `npm run build-component` 與 `npm pack`，再在應用程式中用 `npm install` 安裝產生的 `.tgz` 檔案。

## 開發

需要 **Node.js 22.12 或更新的 22.x，或 Node.js 24+**。開啟 Vite 顯示的網址（通常為 `http://127.0.0.1:5173`）。`npm test` 執行 Vitest；`npm run build` 將範例建置到 `demo-dist/`，`npm run build-component` 將程式庫、樣式與型別宣告輸出到 `dist/`。完整指令請參閱[測試說明](./testing.md)。

```sh
npm ci
npm run dev
```

## [線上範例](https://dabeng.github.io/vue-orgchart/)

桌面版左側是範例目錄，右側顯示可操作的圖表與可複製的 Vue 原始碼（**Source code**）。行動裝置可點選 **Demos** 開啟目錄。下圖用來說明 OrgChart 系列共用的圖表版面。

| 9.0 範例 | 線上體驗 |
| --- | --- |
| 匯報關係圖 | [共用助理](https://dabeng.github.io/vue-orgchart/#/multi-parent)、[矩陣職責](https://dabeng.github.io/vue-orgchart/#/matrix-reporting)、[分層配置](https://dabeng.github.io/vue-orgchart/#/layered-layout) |
| 實務情境 | [跨地區匯報](https://dabeng.github.io/vue-orgchart/#/global-reporting)、[交接時間軸](https://dabeng.github.io/vue-orgchart/#/reorg-timeline)、[服務支援](https://dabeng.github.io/vue-orgchart/#/service-coverage)、[合資持股](https://dabeng.github.io/vue-orgchart/#/joint-ventures) |
| 導覽與編輯 | [鍵盤導覽](https://dabeng.github.io/vue-orgchart/#/keyboard-navigation)、[同層排序](https://dabeng.github.io/vue-orgchart/#/sort-siblings)、[指定位置插入](https://dabeng.github.io/vue-orgchart/#/insert-siblings)、[就地更新](https://dabeng.github.io/vue-orgchart/#/update-node)、[自行車物料清單](https://dabeng.github.io/vue-orgchart/#/bicycle-parts) |

- [繪製包含 10,000 個節點的組織圖](https://dabeng.github.io/vue-orgchart/#/10000-nodes)

載入時繪製全部 10,000 張卡片，工作台顯示目前裝置的實測繪製時間。

![繪製包含 10,000 個節點的組織圖](https://dabeng.github.io/OrgChart/img/10000-nodes.png)

- [用 HTML 清單建立組織圖](https://dabeng.github.io/vue-orgchart/#/ul-datasource)

- [用本機 JSON 建立組織圖](https://dabeng.github.io/vue-orgchart/#/local-datasource)

- [載入含 `parent_id` 的扁平記錄](https://dabeng.github.io/vue-orgchart/#/flat-datasource)

- [平移與縮放組織圖](https://dabeng.github.io/vue-orgchart/#/pan-zoom)

- [由下而上繪製](https://dabeng.github.io/vue-orgchart/#/bottom2top)

- [由左至右繪製](https://dabeng.github.io/vue-orgchart/#/left2right)

- [由右至左繪製](https://dabeng.github.io/vue-orgchart/#/right2left)

- [分別展開與收合左右同層節點](https://dabeng.github.io/vue-orgchart/#/toggle-sibs-resp)

- [從遠端資料來源取得完整階層](https://dabeng.github.io/vue-orgchart/#/ajax-datasource)

- [按需載入相關節點](https://dabeng.github.io/vue-orgchart/#/ondemand-loading-data)

由應用程式發出請求；`loadChildren()` 避免同一節點重複載入，並將中止訊號傳給載入函式。

![按需載入相關節點](https://dabeng.github.io/OrgChart/img/ondemand-loading-data.gif)

- [用 `createNode` 自訂節點](https://dabeng.github.io/vue-orgchart/#/option-createNode)

- [將組織圖匯出為 PNG](https://dabeng.github.io/vue-orgchart/#/export-chart)

- [匯出含頭像的組織圖](https://dabeng.github.io/vue-orgchart/#/export-chart-with-pictures)

跨來源頭像需設定 `crossorigin="anonymous"`，圖片伺服器也必須允許 CORS。

![匯出含頭像的組織圖](https://dabeng.github.io/OrgChart/img/export-chart-with-pictures.png)

- [將組織圖匯出為 PDF](https://dabeng.github.io/vue-orgchart/#/export-chart-pdf)

- [將組織圖與 OpenLayers 地圖連動](https://dabeng.github.io/vue-orgchart/#/integrate-map)

- [互動式新增與移除節點](https://dabeng.github.io/vue-orgchart/#/edit-chart)

- [編輯橫向與縱向混排的組織圖](https://dabeng.github.io/vue-orgchart/#/edit-hybrid-chart)

- [拖放節點以調整隸屬關係](https://dabeng.github.io/vue-orgchart/#/drag-drop)

用 `draggable` 啟用拖放，用 `dropCriteria` 限制可放置的目標。

- [用 `getHierarchy()` 儲存目前階層](https://dabeng.github.io/vue-orgchart/#/get-hierarchy)

- [將目前階層儲存為扁平記錄](https://dabeng.github.io/vue-orgchart/#/get-flat-datasource)

- [用 CSS 類別為節點上色](https://dabeng.github.io/vue-orgchart/#/color-coded)

- [從指定階層改為垂直排列](https://dabeng.github.io/vue-orgchart/#/vertical-level)

- [預先收合指定分支](https://dabeng.github.io/vue-orgchart/#/default-collapsed)

- [將後代節點展開至指定深度](https://dabeng.github.io/vue-orgchart/#/expand-to-given-depth)

- [用新資料或選項更新組織圖](https://dabeng.github.io/vue-orgchart/#/reload-data)

- [使用自訂節點範本](https://dabeng.github.io/vue-orgchart/#/custom-template)

- [將節點放在特定階層](https://dabeng.github.io/vue-orgchart/#/level-offset)

![將節點放在特定階層](https://dabeng.github.io/OrgChart/img/level-offset.png)

- [設定不同的節點寬度](https://dabeng.github.io/vue-orgchart/#/nodes-of-different-widths)

![設定不同的節點寬度](https://dabeng.github.io/OrgChart/img/nodes-of-different-widths.png)

- [讓組織圖適應窄螢幕](https://dabeng.github.io/vue-orgchart/#/responsive-design)

- [在混合配置中拖放節點](https://dabeng.github.io/vue-orgchart/#/drag-drop-hybrid-chart)

- [只將選定的分支垂直排列](https://dabeng.github.io/vue-orgchart/#/data-prop-hybrid)

![只將選定的分支垂直排列](https://dabeng.github.io/OrgChart/img/data-prop-hybrid.png)

- [用 Font Awesome 替換內建圖示](https://dabeng.github.io/vue-orgchart/#/custom-icons)

- [緊密排列含有大量子節點的分支](https://dabeng.github.io/vue-orgchart/#/data-prop-compact)

![緊密排列含有大量子節點的分支](https://dabeng.github.io/OrgChart/img/data-prop-compact.png)

- [繪製包含配偶群組的家譜](https://dabeng.github.io/vue-orgchart/#/family-tree)

![繪製包含配偶群組的家譜](https://dabeng.github.io/OrgChart/img/family-tree.png)

- [從扁平記錄建立同一棵家譜樹](https://dabeng.github.io/vue-orgchart/#/family-tree-with-flat-datasource)

先用 `flatToFamily()` 轉換含 `family_id` 與 `parent_id` 的紀錄，再繫結到元件。

- [在家譜中顯示自訂欄位標籤](https://dabeng.github.io/vue-orgchart/#/familytree-custom-properties)

![在家譜中顯示自訂欄位標籤](https://dabeng.github.io/OrgChart/img/familytree-custom-properties.png)

- [用小地圖瀏覽組織圖](https://dabeng.github.io/vue-orgchart/#/minimap)

![用小地圖瀏覽組織圖](https://dabeng.github.io/OrgChart/img/minimap.png)

- [將選取的節點置中](https://dabeng.github.io/vue-orgchart/#/center-on-selected-node)

- [依名稱篩選節點](https://dabeng.github.io/vue-orgchart/#/filter-node)

- [標示隸屬路徑](https://dabeng.github.io/vue-orgchart/#/report-path)

- [標示父節點、子節點或同層節點](https://dabeng.github.io/vue-orgchart/#/get-related-nodes)

- [搭配混合配置、展開深度、同層切換與導覽](https://dabeng.github.io/vue-orgchart/#/options-hybrid-navigation)

- [搭配緊密配置、拖放規則、平移與縮放](https://dabeng.github.io/vue-orgchart/#/options-compact-drag)

- [搭配橫向配置、自訂欄位、範本與圖示](https://dabeng.github.io/vue-orgchart/#/options-horizontal-template)

- [搭配由下而上配置、導覽與 PDF 匯出](https://dabeng.github.io/vue-orgchart/#/options-export-navigation)

### 在本機執行範例

在儲存庫根目錄執行下列指令。

```sh
npm ci
npm run dev
```

### 展開與收合迴歸測試

```sh
npx playwright install chromium
npm run test:e2e -- test/e2e/demos.spec.ts -g "collapse|expansion"
```

### 家譜迴歸測試

```sh
npm run test:e2e -- test/e2e/family.spec.ts
```

## 使用

### 實例化組織結構圖

```vue
<script setup lang="ts">
import { shallowRef } from 'vue'
import OrgChart from '@dabeng/vue-orgchart'
import '@dabeng/vue-orgchart/style.css'
const data = shallowRef({ id: '1', name: '總經理', children: [{ id: '2', name: '部門經理' }] })
</script>
<template><OrgChart v-model:data="data" pan zoom minimap draggable /></template>
```

`datasource`、`node-click`、全域 `app.use(OrgChart)` 仍可使用。元件方法透過 `ref` 呼叫，節點參數可用 ID、資料或原生元素。

### Vue 元件繫結

以下根據目前元件的 ChartOptions、OrgChartInstance、插槽與 Vue emits 說明，不是另一套函式庫的建構函式說明。設定使用響應式 props，操作透過元件模板 ref。一般變更設定不需 init，也不傳容器選擇器。

```vue
<script setup lang="ts">
import { reactive, shallowRef, useTemplateRef } from 'vue'
import OrgChart, { type ChartOptions, type OrgChartInstance, type OrgNode } from '@dabeng/vue-orgchart'
import '@dabeng/vue-orgchart/style.css'
const chart = useTemplateRef<OrgChartInstance>('chart')
const data = shallowRef<OrgNode>({ id: 'company', name: 'Company',
  children: [{ id: 'engineering', name: 'Engineering' }] })
const options = reactive<ChartOptions>({ direction: 't2b', pan: true })
function addTeam() {
  chart.value?.addChildren('engineering', [{ id: 'platform', name: 'Platform' }])
}
</script>
<template>
  <OrgChart ref="chart" v-model:data="data" v-bind="options" />
  <button @click="options.direction = 'l2r'">Horizontal layout</button>
  <button @click="addTeam">Add team</button>
</template>
```

掛載前與卸載後 ref 為 null；在事件函式、onMounted 或渲染完成後呼叫。優先用 props 管理設定；setOptions 的命令式值會覆寫同名 prop，直到其他命令式設定替換，不宜混用兩個來源。

### 資料來源範例

支援巢狀 JSON、無序 parent_id 單根表、HTMLUListElement、二維家庭陣列與 null。來源會複製，不會因編輯而修改原始物件。持久化使用 getHierarchy(true)、getFlatDatasource 或 v-model 快照。數字/字串 ID 匹配，零有效；非法/重複 ID、缺少父節點或循環會拒絕。

children 為子節點或家庭群組；collapsed 初始收合；className 附加樣式，子節點 slide-up 保留初始收合相容用法；hybrid 優先採垂直分支，compact 選擇緊湊分支。levelOffset 僅改視覺位置。width/height 為正數像素，插槽也會自動量測。家庭成員各自擁有後代，編輯不連帶刪除配偶。

family_id 只供 flatToFamily 轉換，parent_id 不能單獨表示配偶。無 ID 的巢狀資料可渲染，但持久化要求全部節點有 ID。自訂欄位保留且必須可結構化複製，資料中不要放函式。

### 資料屬性

| 欄位 | 型別 | 說明 |
| --- | --- | --- |
| `id` | 非空字串或有限數字 | 預設識別欄位，可用 `nodeId` 更換。匯出的每個節點都須有唯一 ID，`0` 有效。 |
| `name`、`title` | 字串 | 預設標題與內容，可分別透過 `nodeTitle`、`nodeContent` 更換。 |
| `children` | `OrgNode[]` 或 `OrgNode[][]` | 一般子節點陣列，或依家庭分組的二維陣列。 |
| `parent_id` | ID 或 `null` | 扁平紀錄的父節點 ID；`null` 或省略表示根節點。 |
| `family_id` | ID | 由 `flatToFamily()` 用於還原家庭群組。 |
| `collapsed` | 布林值 | 初始收合子節點。舊資料也可透過子節點的 `slide-up` 類別收合父節點。 |
| `className` | 字串 | 附加節點的 CSS 類別。 |
| `hybrid`、`compact` | 布林值 | 垂直或緊湊分支；垂直排列優先。 |
| `levelOffset` | 數字 | 調整視覺階層，不變更父子關係。 |
| `width`、`height` | 正數 | 節點尺寸（像素）；自訂內容也可自動量測。 |
| 自訂欄位 | 可結構化複製的值 | 保留給插槽、回呼與快照使用。資料中不要放函式。 |

#### 帶 `parent_id` 的扁平陣列

```ts
const rows = [
  { id: 2, parent_id: 0, name: '工程部' },
  { id: 0, parent_id: null, name: '公司' },
]
```

直接繫結 `:data="rows"`。家譜則先呼叫 `flatToFamily(rows, nodeId)`，再繫結回傳的分組陣列。

### 選項

模板採 kebab-case，例如 :visible-level；物件採 camelCase。空圖沒有必填 prop；未設定表示 undefined。

| Prop | 型別 | 預設 | 契約 |
| --- | --- | --- | --- |
| `data` | Datasource | null | 巢狀物件、扁平/家庭陣列、UL 或 null。 |
| `datasource` | Datasource | null | data 別名；同時非空時 data 優先，建議只綁一個。 |
| `nodeId` | string | id | ID 欄位；非空字串或有限數字。 |
| `nodeTitle` | string | name | 跳脫的標題文字欄位，也是過濾欄位。 |
| `nodeContent` | string | title | 內容欄位；空字串僅顯示標題。 |
| `direction` | Direction | t2b | t2b 上到下、b2t 下到上、l2r 左到右、r2l 右到左。 |
| `visibleLevel` | 非負整數或 boolean | 999 | true = 999、false = 第一層、0 隱藏初始全部。 |
| `verticalLevel` | 整數 >= 2 | 未設定 | 從實際層級起垂直排列，優先於 compact。 |
| `compact` | boolean 或 `(data: OrgNode) => boolean` | 未設定 | 全域或選擇分支緊湊排列；保留資料 compact，垂直/hybrid 優先。 |
| `toggleSiblingsResp` | boolean | false | 兩個兄弟按鈕分別切換各側。 |
| `pan` | boolean | false | 從背景拖動平移，不攔截節點按鈕。 |
| `zoom` | boolean | false | 滾輪與雙指錨點縮放。 |
| `minimap` | boolean | false | 小地圖指標、滾輪、鍵盤導航；其滾輪獨立於 zoom。 |
| `zoomoutLimit` | number | 0.5 | 包含邊界的最小比例，有限正數。 |
| `zoominLimit` | number | 7 | 最大比例，不得小於最小值；非法限制拋 RangeError。 |
| `draggable` | boolean | false | HTML 拖放與觸控長按，保留結構驗證。 |
| `drag` | boolean | false | 拖放別名，顯式 draggable 優先。 |
| `dropCriteria` | `(dragged, oldParent, target) => boolean` | 未設定 | 接收 DOM 元素、舊父元素或 null、目標元素；加入業務限制。 |
| `chartClass` | string | 空字串 | 內部圖表附加 class。 |
| `nodeTemplate` | `(data) => VNode / VNode[] / string` | 未設定 | 優先插槽；HTML 字串需可信或已淨化。 |
| `createNode` | `(element: HTMLElement, data: OrgNode) => void` | 未設定 | 節點掛載後的 DOM 擴充鉤子，不是 Vue 渲染函式；沒有預建控制。 |
| `initCompleted` | `(chartElement: HTMLElement) => void` | 未設定 | 掛載/init 後，不保證圖片或量測完成。 |
| `icons` | Partial Icons | Lucide 回退 | 自行載入外部 CSS 圖示樣式。 |
| `exportButton` | boolean | false | 內建匯出按鈕。 |
| `exportButtonName` | string | Export | 匯出按鈕文字。 |
| `exportFilename` | string | OrgChart | 預設檔名，不含副檔名。 |
| `exportFileextension` | png / pdf | png | 預設匯出格式。 |
| `exportScale` | number | 2 | 畫布解析度倍數，非法值使用 1；PDF 保持邏輯大小。 |

icons 欄位為 `theme`、`parentNode`、`expandToUp`、`collapseToDown`、`collapseToLeft`、`expandToRight`、`collapsed`、`expanded`；未指定回退到 Lucide。theme 是共用類別。收合箭頭向內，展開向外，邊緣隨方向變更；緊湊子節點保留加減號。

### 方法

#### 資料與生命週期契約

下列方法經 chart.value 呼叫，型別為 OrgChartInstance。NodeRef 為 ID、含設定 ID 的資料或 HTMLElement，建議用 ID。未知節點拋 Error。資料快照同步取得；編輯後查 DOM 先 await nextTick。除特別列出，方法回傳 void。

#### API 參考

以下依生命週期、編輯與載入、查詢、展開與篩選、視口與小地圖、匯出排列。優先傳遞節點 ID；修改後若要讀取更新後的 DOM，請先 `await nextTick()`。

#### chart / chartContainer

chart.value 的唯讀 DOM getter，不是其他 Vue ref。chart 是渲染元素，銷毀後 null；chartContainer 是捲動容器，未附加時可 null。僅用於量測/整合，不直接改結構。

#### init(options = {})

可選 Partial ChartOptions，預設空物件；回傳 OrgChartInstance。重新初始化並重設展開/選取，未換 data 時保留編輯；可恢復已銷毀圖表。一般 props 變更不用呼叫。

#### setOptions(options) / setOptions(name, value)

Partial ChartOptions 或選項名與值；回傳 OrgChartInstance。驗證後套用，普通佈局更新保留資料/導航；visibleLevel 重設展開，替換 data 或 nodeId 重建模型。命令值覆寫同名 prop。

#### destroy()

無參數；回傳 OrgChartInstance。可重複清除圖表、請求、觀察器、手勢、影格工作。卸載自動執行；掛載中的 ref 仍存在但 chart getter 為 null，可用 init 恢復。

#### addAncestors(data, parentId)

必填祖先 Datasource 與接收舊根的祖先 NodeId；回傳 void。parentId 必須位於新資料內，現有根群組附加到該祖先。

#### addDescendants(data, parent)

必填 OrgNode[] 或 OrgNode[][]，再傳父 NodeRef；回傳 void。資料在前的 addChildren 別名，追加並展開，不取代舊子節點。

#### addParent(currentRoot, data)

必填目前根 NodeRef 與有 ID 的新父 OrgNode；回傳 void。包裝根層級；非根會拒絕，普通改父級用 moveNode。

#### addSiblings(node, data, position?)

省略位置會附加於末端；傳入 `before` 或 `after`，可在目標或其家庭群組前後依序插入多筆資料。啟用 `sortableSiblings` 後可拖至同層邊緣或間隙排序；同時啟用 `draggable` 時拖至中央可更換主管。排序事件帶有 `position`。

必填錨點 NodeRef 與 OrgNode[] 或 OrgNode[][]；回傳 void。追加相同父級的兄弟群組。普通樹根先加父節點，不能直接加兄弟。

#### addChildren(node, data)

必填父 NodeRef 與 OrgNode[] 或 OrgNode[][]；回傳 void。追加且展開父節點，新增 ID 必須全圖唯一。

```ts
chart.value?.addChildren('engineering', [{ id: 'design', name: 'Design' }])
await nextTick()
const element = chart.value?.getNode('design')
```

#### removeNodes(node)

必填 NodeRef；回傳 void。移除成員與後代、取消關聯請求並修復選取，不移除周圍配偶。移除最後/普通根會銷毀清理。

#### moveNode(node, target)

必填成員與新父 NodeRef；回傳 void。移動成員及後代，保留配偶；根、自身、現父、後代或 dropCriteria 拒絕會拋錯。node-drop 在成功後通知，不可 preventDefault 取消；程式操作不要求 draggable。

#### loadChildren(node, loader)

必填 NodeRef 與 `(data: OrgNode, signal: AbortSignal) => Promise<OrgNode[] | OrgNode[][]>`；回傳 `Promise<boolean>`。傳複製資料，同節點去重，成功追加並發 load。重複/取消/過期為 false；其他錯誤發 load-error 並拒絕，呼叫端仍需 catch。替換資料、移除節點或卸載會取消；不自動推測遠端關係。

```ts
async function loadTeam() {
  try {
    await chart.value?.loadChildren('engineering', async (node, signal) => {
      const response = await fetch(`/api/children/${node.id}`, { signal })
      if (!response.ok) throw new Error(`HTTP ${response.status}`)
      return response.json()
    })
  } catch (error) { console.error(error) }
}
```

#### getHierarchy(includeNodeData = false)

可選 boolean 預設 false；回傳複製的 ID/children 層級，true 包含完整資料，家庭保留群組陣列。包含載入的隱藏後代。空圖或缺 ID 回傳錯誤字串，保存前先檢查 typeof。

#### getFlatDatasource()

無參數；回傳深度優先的扁平副本，包含隱藏節點，重算 parent_id、根為 null，排除 children/level/內部 parentId。錯誤同 getHierarchy；家庭 family_id 為該次快照臨時識別，還原先 flatToFamily，不直接當單根表。

#### getNode(node)

必填 NodeRef；回傳已註冊 HTMLElement 或 null。未知參照拋 Error；null 表示已知資料尚未註冊元素。隱藏元素仍可能存在，狀態用 getNodeState。

#### getNodeState(node, relation?)

必填 NodeRef，可選 parent / children / siblings；省略查自身。回傳 `{ exist, visible }` boolean。visible 指至少一個已載入關係邏輯可見，不代表畫面交集或伺服器未知資料。

#### getParent(node)

必填 NodeRef；回傳父 HTMLElement 或 null，包含已載入但隱藏的父元素，根為 null。

#### getChildren(node)

必填 NodeRef；回傳直接子 HTMLElement[]，含隱藏，不遞迴。家庭查自己的孩子，不使用配偶共享控制回退。

#### getSiblings(node)

必填 NodeRef；回傳相同父級除自身外成員 HTMLElement[]，含隱藏，不是每家庭只回一筆。

#### getRelatedNodes(node, relation)

必填 NodeRef 和 parent / children / siblings。parent 回 HTMLElement 或 null，其他回 HTMLElement[]；顯示狀態另查 getNodeState。

#### getPath(node)

必填 NodeRef；回傳從根至該成員的複製 OrgNode[]，含自身與隱藏祖先，適合路徑/麵包屑。

#### hideParent(node)

必填 NodeRef；回傳 void。隱藏祖先與沿途兄弟家庭，保留目前後代路徑，不刪資料。

#### showParent(node)

必填 NodeRef；回傳 void。僅恢復一層父家庭，不恢復隱藏的兄弟家庭；沿路多次呼叫可恢復更多祖先，不是全部展開。

#### hideChildren(node)

必填 NodeRef；回傳 void。收合載入後代及深層分支；再次展開僅恢復直接子群組，與原版導覽一致。僅一方擁有孩子時，配偶可用共享控制。

#### showChildren(node)

必填 NodeRef；回傳 void。展開直接子群組，保留深層收合，不會發出遠端請求。

#### hideSiblings(node, direction?)

必填 NodeRef，可選 left / right，省略兩側；回傳 void。依邏輯順序隱藏家庭並收合其後代，保留目前配偶組；橫向排列時兩側呈上下。方法方向不依賴 toggleSiblingsResp。

#### showSiblings(node, direction?)

同 hideSiblings 參數；回傳 void。恢復一側或兩側家庭，後代仍保持收合；直接父家庭若隱藏則一併恢復。不變更親子/配偶關係。

#### expandAll(depth = 999)

可選非負整數，預設 999；回傳 void。清除祖先/兄弟隱藏並展開至實際深度；0 全隱藏、1 僅根。非法值拋 RangeError；不請求遠端，不清文字過濾。

#### collapseAll()

無參數；回傳 void。同 expandAll(1)，僅根並重設巢狀展開狀態。

#### filterNodes(keyword)

必填字串；回傳 void。去首尾空白，不區分大小寫比對 nodeTitle，顯示命中與祖先/家庭；空白關閉過濾。過濾中隱藏關係控制，不刪資料或丟失收合狀態。

#### clearFilter()

無參數；回傳 void。清除過濾並還原底層導航狀態；快照始終含全部載入資料。

#### setChartScale(multiplier, anchor?)

必填正數相對倍率，可選容器視口內 `{ x, y }`；回傳 void。1.2 為目前值乘 1.2，不是絕對值。非法/非正忽略，結果限制在含邊界上下限且保持錨點。Vue 呼叫不需 DOM chart。

#### getViewport()

無參數；回傳複製的 `{ x, y, scale }`，不是可修改響應式狀態。即時 UI 用 pan/zoom 或 toolbar 插槽。

#### centerOnNode(node)

必填 NodeRef；回傳 void。顯示祖先路徑並在下一次 Vue 更新後居中量測位置。過濾不自動清除，非匹配節點先 clearFilter。

#### resetView()

無參數；回傳 void。重設平移/捲動與比例 1，比例仍受上下限，不重設資料、選取、過濾或收合。

#### attachMinimap()

無參數；回傳 OrgChartInstance。命令式啟用小地圖並覆寫 prop；應用狀態優先綁 minimap。

#### detachMinimap()

無參數；回傳 OrgChartInstance。命令式停用小地圖，同樣覆寫 minimap prop。

#### updateMinimap(forceRefresh = false)

可選 boolean 預設 false；回傳 void。同步讀容器尺寸與捲動，預覽本身響應式，旗標不額外重建。一般 Vue 更新自動刷新。

#### export(filename?, extension?)

可選檔名與 png/pdf，預設用 exportFilename/exportFileextension；回傳 Promise<HTMLCanvasElement 或 false>。空/忙碌/銷毀為 false，其他失敗發 export-error 並拒絕，兩種結果均清遮罩。擷取可見完整邏輯佈局，不含收合後代，移除控制與變換；data-export-ignore 可排除插槽元素。

#### exportPNG(canvas, filename = 'OrgChart')

必填畫布，可選檔名預設 OrgChart；回傳 `Promise<void>`。下載既有畫布並回收 URL，不管理元件遮罩或事件，錯誤自行 catch。

#### exportPDF(canvas, filename = 'OrgChart', exportScale = 1)

必填畫布，可選檔名與正有限倍數，預設 OrgChart / 1；回傳 `Promise<void>`。非法倍數用 1，頁面尺寸為像素除倍數，不管理元件遮罩或事件。

### 插槽

| 插槽 | 參數與行為 |
| --- | --- |
| `node`、`default` | `{ nodeData, node, selected, expanded, loading }`；node 是資料別名，狀態為 boolean。具名 node 優先，只替換內容，保留控制。 |
| `toolbar` | `{ chart, viewport }`；chart 是 OrgChartInstance，viewport 響應式，兩者不是模板 ref/DOM。 |
| `empty` | 無參數，沒有載入記錄時顯示。 |

插槽按鈕用 @click.stop，結構編輯走方法或替換來源。預設文字跳脫，HTML 模板需淨化。createNode 是掛載後 DOM 擴充，並非一般 Vue 模板替代方案。

### 事件

| Vue 事件 | 載荷與時機 |
| --- | --- |
| `node-click`、`select` | 節點選取時，複製 OrgNode。 |
| `deselect` | 點擊畫布空白處或按 Escape 取消選取，無事件資料。 |
| `change`、`update:data`、`update:datasource` | 結構編輯後完整階層快照，最後根移除為 null。 |
| `init` | 掛載或 init 下一次 DOM 更新的 HTMLElement。 |
| `show`、`hide` | `{ node, relation }`，關係顯示操作，node 為資料。 |
| `node-drop` | 成功移動後 `{ draggedNode, dropZone }` 資料快照，不是 DOM。 |
| `load` | 成功插入的 `{ node, data }`。 |
| `load-error` | 非取消失敗的 `{ node, error }`，Promise 同時拒絕。 |
| `pan`、`zoom` | 視口更新 `{ x, y, scale }`。 |
| `export` | 下載成功 `{ canvas, filename, extension }`。 |
| `export-error` | 匯出失敗 `{ error }`，呼叫端仍需 catch。 |

Vue 直接傳載荷，不讀 event.detail，也不能 preventDefault 取消操作；限制拖放用 dropCriteria。v-model:data 接 update:data，v-model:datasource 是別名，僅選一個綁定。原樣回傳元件自己的快照保留導航，不同來源替換會重建模型。選取/過濾/視口不發結構更新。

### 使用技巧

#### 樣式、資料助手與型別

先匯入套件 CSS，設定元件高度。scoped 樣式可使用 :deep 存取內部節點。卡片寬度 `--oc-node-width` 預設為 130px，單列最小高度 `--oc-row-height` 為 20px，過渡時間 `--oc-duration` 為 300ms。連線、背景與控制項顏色隨主題切換。尊重系統減少動畫偏好。

`flatToTree(rows, nodeId = 'id')` 與 `ulToTree(element, nodeId = 'id')` 回 OrgNode 或 null；`flatToFamily(rows, nodeId = 'id')` 回 OrgNode[][]。直接從套件匯入，不透過 ref；不變更來源，家庭還原需要 family_id。

公開型別有 OrgChartInstance、ChartOptions、OrgNode、Datasource、NodeRef、NodeId、Direction、Relation、NodeState、Viewport、Icons、ChartEvent。使用 type import 描述應用處理函式；Datasource 包含物件、陣列、UL、null。更多完整 Vue 範例見 [英文 README](README.md#methods)。

#### 如何恢復視口？

圖表平移或縮放後找不到時，呼叫 `chart.value?.resetView()` 恢復初始視口；若要定位特定節點，請用 `centerOnNode(id)`。

## 浏覽器兼容性檢查

請使用支援 `ResizeObserver` 與 Pointer Events 的現代 Chrome、Edge、Firefox 或 Safari。不支援 Internet Explorer。自動化瀏覽器測試涵蓋桌面 Chromium 與行動版 Chromium 模擬環境。
