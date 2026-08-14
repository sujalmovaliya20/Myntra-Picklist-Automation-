import { defineConfig } from 'vite';
import { resolve } from 'path';

export default defineConfig({
  build: {
    emptyOutDir: false,
    outDir: 'dist',
    lib: {
      entry: resolve(__dirname, 'src/injected/xsrf-interceptor.js'),
      name: 'XsrfInterceptor',
      formats: ['iife'],
      fileName: () => 'injected/xsrf-interceptor.js',
    },
  },
});
