import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['src/**/*.test.ts'],
    environment: 'node',
    // Handlers emit one JSON log line per request. Keep it out of test output.
    onConsoleLog: (log) => !log.startsWith('{"event"'),
  },
});
