import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import process from 'node:process'

// Exercise the archive as a consumer, not an import of the library's source tree.
const root = process.cwd(), work = path.join(root, `.package-check-${process.pid}`)
mkdirSync(work)
try {
  const [pack] = JSON.parse(execFileSync(process.execPath, [process.env.npm_execpath, 'pack', '--ignore-scripts', '--json', '--pack-destination', work], { encoding: 'utf8' }))
  const { version, name } = JSON.parse(readFileSync('package.json', 'utf8'))
  assert.equal(pack.version, version)
  const files = pack.files.map(f => f.path)
  for (const required of ['dist/vue-orgchart.js', 'dist/vue-orgchart.cjs', 'dist/vue-orgchart.css', 'dist/types/components/public-api.d.ts', 'README.zh-cn.md', 'README.zh-tw.md']) assert.ok(files.includes(required), required)
  assert.ok(!files.some(p => /^(?:src|test|node_modules|demo-dist)\//.test(p)))
  const install = path.join(work, 'node_modules', ...name.split('/'))
  mkdirSync(install, { recursive: true })
  execFileSync('tar', ['-xf', path.join(work, pack.filename), '-C', install, '--strip-components', '1'])
  writeFileSync(path.join(work, 'package.json'), JSON.stringify({ name: 'vue-orgchart-consumer', private: true, type: 'module' }))
  const consumer = `
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import component, { OrgChart, flatToTree } from '${name}'
const require = createRequire(import.meta.url)
assert.equal(component, OrgChart)
assert.equal(typeof component.install, 'function')
assert.equal(typeof require('${name}').OrgChart.install, 'function')
assert.ok(require.resolve('${name}').includes('node_modules'), 'must load the extracted archive')
assert.ok(require.resolve('${name}/style.css').endsWith('.css'))
assert.equal(flatToTree([{ id: 1 }]).id, 1)
`
  writeFileSync(path.join(work, 'consumer.mjs'), consumer)
  execFileSync(process.execPath, ['consumer.mjs'], { cwd: work, stdio: 'inherit' })
  writeFileSync(path.join(work, 'consumer.ts'), `
import OrgChart, { type GraphData, type ChartOptions, type OrgChartInstance } from '${name}'
const data: GraphData = { nodes: [{ id: 'a' }, { id: 'b' }], edges: [{ from: 'a', to: 'b' }] }
const options: ChartOptions = { data, dataFormat: 'graph', keyboardNavigation: true, edgeTypes: { other: { lineStyle: 'dashed' } } }
declare const instance: OrgChartInstance
instance.init(options).getParents('b')
instance.getEdges({ to: 'b' })
instance.updateNode('a', { title: 'Manager' })
OrgChart.install
`)
  // Keep the fixture independent of the repo tsconfig, like a Vue/Vite consumer.
  execFileSync(process.execPath, [path.join(root, 'node_modules/typescript/bin/tsc'), '--ignoreConfig', '--strict', '--noEmit', '--target', 'ES2022', '--module', 'ESNext', '--moduleResolution', 'Bundler', 'consumer.ts'], { cwd: work, stdio: 'inherit' })
  process.stdout.write(`${pack.name}@${pack.version}: ${files.length} packed files; ESM, CJS, CSS and TypeScript consumer passed\n`)
} finally {
  rmSync(work, { recursive: true, force: true })
}
