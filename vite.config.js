import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { magazineShelf } from './scripts/magazine-shelf.mjs'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), magazineShelf()],
})
