import { FoundationSeeder } from './foundation.seeder';
import { runWithSeedApp } from './run-seeder';
import { seedTicketFieldsDemo } from './tickets-fields-demo.seeder';

runWithSeedApp(['log', 'warn', 'error'], async (app) => {
  await app.get(FoundationSeeder, { strict: false }).run();
  await seedTicketFieldsDemo(app);
});
