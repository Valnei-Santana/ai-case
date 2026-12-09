import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { testDatabaseUrl } from './test-database';

export default function migrateTestDatabase(): void {
  const prismaCli = join(__dirname, '../../node_modules/prisma/build/index.js');
  execFileSync(process.execPath, [prismaCli, 'migrate', 'deploy'], {
    cwd: join(__dirname, '../..'),
    env: { ...process.env, DATABASE_URL: testDatabaseUrl() },
    stdio: 'inherit',
  });
}
