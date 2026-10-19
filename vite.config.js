import { defineConfig } from 'vite';

export default defineConfig({
  server: {
    host: '0.0.0.0',
    allowedHosts: ['.manus.computer', '.manus.computer.local']
  },
  preview: {
    host: '0.0.0.0',
    allowedHosts: ['.manus.computer', '.manus.computer.local']
  }
});
