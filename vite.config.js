import { defineConfig } from 'vite';

export default defineConfig({
  base: process.env.VITE_BASE_PATH || '/',
  server: {
    host: '0.0.0.0',
    allowedHosts: ['.manus.computer', '.manus.computer.local'],
    proxy: {
      '/api': 'http://127.0.0.1:5000'
    }
  },
  preview: {
    host: '0.0.0.0',
    allowedHosts: ['.manus.computer', '.manus.computer.local']
  }
});
