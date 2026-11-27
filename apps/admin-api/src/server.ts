import fs from 'node:fs'
import path from 'node:path'
import { env } from './config/env.js'
import { createApp } from './app.js'
import { startScheduler } from './jobs/scheduler.js'

fs.mkdirSync(path.resolve(env.UPLOAD_DIR), { recursive: true })
const app = createApp()
app.listen(env.PORT, () => {
  startScheduler()
  console.log(`admin-api listening on ${env.PORT}`)
})
