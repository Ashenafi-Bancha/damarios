/**
 * Loads (or with --remove, deletes) the demonstration data. Local and staging use only:
 *   npm run db:demo            load / reset
 *   npm run db:demo -- --remove
 */
import 'dotenv/config';

process.env.TZ = process.env.TZ || 'Africa/Addis_Ababa';
import { PrismaClient } from '@prisma/client';
import { clearDemo, loadDemo } from '../src/lib/demoData';

const prisma = new PrismaClient();

async function main() {
  if (process.env.NODE_ENV === 'production' && process.env.ALLOW_DEMO_DATA !== 'true') throw new Error('Demo data is switched off in production (set ALLOW_DEMO_DATA=true for a staging server).');
  if (process.argv.includes('--remove')) {
    await clearDemo(prisma);
    console.log('Demonstration data removed.');
    return;
  }
  const counts = await loadDemo(prisma);
  console.log(`Demonstration data loaded: ${counts.orders} orders, ${counts.customers} customers, ${counts.students} students.`);
}

main().catch((e) => { console.error(e); process.exitCode = 1; }).finally(() => prisma.$disconnect());
