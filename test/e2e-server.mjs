import { createServer } from 'vite'
import { log } from 'node:console'

// Let the OS bind a free port; never probe and then race another runner to claim it.
const server = await createServer({ server: { host: '127.0.0.1', port: 0, strictPort: true, hmr: false } })
await server.listen()
log(`Vue gallery ready: http://127.0.0.1:${server.httpServer.address().port}`)
