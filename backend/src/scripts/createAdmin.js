// Usage: node src/scripts/createAdmin.js admin@example.com 'StrongPassw0rd' "Admin Name"
import { initDb, closeDb } from '../config/db.js';
import { migrate } from '../config/migrate.js';
import { ensureAdmin } from '../services/authService.js';

const [email, password, name = 'Match Admin'] = process.argv.slice(2);
if (!email || !password || password.length < 8) {
  console.error('Usage: npm run create-admin -- <email> <password(min 8)> [name]');
  process.exit(1);
}
await initDb();
await migrate();
const id = await ensureAdmin(email.toLowerCase(), password, name);
console.log(`Admin ready (user id ${id}). Existing users are promoted without changing their password.`);
await closeDb();
