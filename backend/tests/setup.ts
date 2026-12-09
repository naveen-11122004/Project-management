import dotenv from 'dotenv';
import { expand } from 'dotenv-expand';

expand(dotenv.config());

// Executed by vitest before any test file (and before the app is imported):
// point the application at the dedicated test database.
process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = process.env.DATABASE_URL_TEST ?? process.env.DATABASE_URL;
process.env.JWT_SECRET = process.env.JWT_SECRET ?? 'flowexec-local-test-secret';
