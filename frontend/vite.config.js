import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const defaultUrl = mode === 'production' 
    ? 'https://humanoidreqspecapp.onrender.com' 
    : 'http://localhost:5000';
  const rawBackend = env.VITE_BACKEND_URL || env.BACKEND_URL || defaultUrl;
  const cleanBackend = rawBackend.replace(/\/+$/, '');

  return {
    plugins: [react()],
    define: {
      'import.meta.env.VITE_BACKEND_URL': JSON.stringify(cleanBackend)
    },
    server: {
      host: true,
      port: 5173
    }
  };
})

