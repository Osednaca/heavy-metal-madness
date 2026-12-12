import { defineConfig } from 'vite'

export default defineConfig({
  base: './',
  server: { allowedHosts: ['organic-memphis-external-brown.trycloudflare.com'] },
  build: { target: 'es2022' },
})
