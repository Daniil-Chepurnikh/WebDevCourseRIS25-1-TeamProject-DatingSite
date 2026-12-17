export const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL ?? 'postgres://blizko:blizko@127.0.0.1:5432/blizko_test';

export const TEST_JWT_SECRET = 'test-secret-at-least-16-chars-long';
