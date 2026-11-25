import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    environment: 'node', // Pure_Layers only; no browser global
    include: ['tests/**/*.test.ts'], // a pattern, so a new test file in any area is found with no edit here
    globals: false, // every test file imports describe/it/expect explicitly
    reporters: ['default'],
    testTimeout: 10_000, // the sim-stepping properties run many iterations of a 200-minute replay
  },
})
