import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
export default defineConfig({
  envDir: '..',
  plugins: [react()],
  build: { rollupOptions: { output: { manualChunks(id) {
    if (id.includes('monaco-editor') || id.includes('@monaco-editor')) return 'monaco';
    if (id.includes('recharts') || id.includes('/d3-')) return 'charts';
    if (id.includes('@xyflow/')) return 'flow';
    if (id.includes('@firebase/') || id.includes('/node_modules/firebase/')) return 'firebase';
    if (id.includes('/node_modules/react/') || id.includes('/node_modules/react-dom/') || id.includes('react-router')) return 'react-vendor';
  } } } },
  test: { environment: 'jsdom', setupFiles: './src/testSetup.ts', pool: 'threads' }
});
