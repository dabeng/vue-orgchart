![Vue OrgChart](./cover.jpg)

# Vue OrgChart [![License: MIT](https://img.shields.io/badge/license-MIT-blue)](./LICENSE) [![npm version](https://img.shields.io/npm/v/@dabeng/vue-orgchart)](https://www.npmjs.com/package/@dabeng/vue-orgchart)

[繁體中文](./README.zh-tw.md) | [English](./README.md)

适用于 Vue 3 的 OrgChart 9.0.0。

**其他版本:** [TypeScript](https://github.com/dabeng/OrgChart) · [JavaScript](https://github.com/dabeng/orgchartjs) · [Web Components](https://github.com/dabeng/webcomponents-orgchart) · [Angular](https://github.com/dabeng/angular-orgchart) · [React](https://github.com/dabeng/react-orgchart)

## 能做什么

- 用嵌套 JSON、带 `parent_id` 的平面记录或 HTML 列表绘制组织结构图，也支持分组家谱数据。
- 用 `{ nodes, edges }` 展示矩阵汇报：同一个人即使有多个上级，也只显示一张卡片。
- 树图支持四种方向、垂直和紧凑布局；可用键盘展开分支，也可平移和缩放。
- 原位更新卡片、插入同级节点，或拖动树节点更换上级和排序。多上级关系图不支持拖拽编辑。
- 用作用域插槽定制卡片，通过模板引用调用图表方法。
- 保存树形数据，或用 `getGraph()` 取得含折叠关系的完整图数据；当前可见的图表可导出为 PNG 或 PDF。

## [在线 API 文档](https://dabeng.github.io/vue-orgchart/docs/zh-cn/) · [完整文档](./docs/README.zh-cn.md)

## [在线示例](https://dabeng.github.io/vue-orgchart/)
