import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    environment: 'node', // Pure_Layers only; no browser global
    include: ['tests/**/*.test.ts'], // a pattern, so a new test file in any area is found with no edit here
    globals: false, // every test file imports describe/it/expect explicitly
    reporters: ['default'],
    testTimeout: 60_000, // a sim-stepping property replays 40 or 80 nights of 200 minutes, 5 to 8 s on a laptop
  },
})
