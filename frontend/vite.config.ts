import { defineConfig, loadEnv } from 'vite'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
const root = fileURLToPath(new URL('../', import.meta.url))
const legacy = [
  'analyzer',
  'lab-lessons',
  'concepts',
  'incidents',
  'troubleshooting',
]
function course() {
  return legacy
    .map((name) =>
      readFileSync(new URL('../' + name + '.js', import.meta.url), 'utf8'),
    )
    .join('\n;\n')
}
export default defineConfig(({ mode }) => {
  const ports = loadEnv(mode, root, ['BACKEND_PORT', 'FRONTEND_PORT'])
  const env = {
    BACKEND_PORT: process.env.BACKEND_PORT || ports.BACKEND_PORT,
    FRONTEND_PORT: process.env.FRONTEND_PORT || ports.FRONTEND_PORT,
  }
  return {
    plugins: [
      {
        name: 'shared-course',
        configureServer(server) {
          server.middlewares.use('/course.js', (_, res) => {
            res.setHeader('Content-Type', 'application/javascript')
            res.end(course())
          })
        },
        generateBundle() {
          this.emitFile({
            type: 'asset',
            fileName: 'course.js',
            source: course(),
          })
        },
      },
    ],
    server: {
      host: '127.0.0.1',
      port: Number(env.FRONTEND_PORT || 5173),
      strictPort: true,
      proxy: { '/api': 'http://127.0.0.1:' + (env.BACKEND_PORT || 8080) },
    },
  }
})
