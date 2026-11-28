import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    environment: 'node',
    fileParallelism: false,
    env: {
      DATABASE_URL: 'postgresql://postgres:postgres@localhost:5432/yanglao_test',
      JWT_SECRET: 'test-jwt-secret-change-me-32chars',
      JWT_REFRESH_SECRET: 'test-refresh-secret-change-me-32',
      PORT: '4001',
      UPLOAD_DIR: 'uploads',
      CORS_ORIGIN: 'http://localhost:5173',
      ENABLE_SCHEDULER: 'false',
      STORAGE_DRIVER: 'local',
    },
  },
})
