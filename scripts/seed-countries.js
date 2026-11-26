const { Pool } = require('pg');
const { DatabaseSync } = require('node:sqlite');
const fs = require('fs');
const path = require('path');

const file = fs.readFileSync(path.join(__dirname, '../src/data/worldCountries.ts'), 'utf8');
const regex = /{\s*code:\s*"([a-z]{2})",\s*name:\s*"([^"]+)"\s*}/g;
const countries = [];
let match;
while ((match = regex.exec(file)) !== null) {
  countries.push({ code: match[1], name: match[2] });
}

console.log(`Parsed ${countries.length} world countries.`);

// Seed local SQLite
try {
  const localDb = new DatabaseSync(path.join(__dirname, '../data/christmas_wallet.sqlite'));
  const insertLocal = localDb.prepare('INSERT OR IGNORE INTO countries (code, name, members, points) VALUES (?, ?, 0, 0)');
  for (const c of countries) {
    insertLocal.run(c.code, c.name);
  }
  const localCount = localDb.prepare('SELECT COUNT(*) as count FROM countries').get().count;
  console.log(`Total countries in local SQLite: ${localCount}`);
} catch(e) {
  console.warn('Local SQLite seed note:', e.message);
}

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  console.log('No DATABASE_URL set. Skipping cloud database seeding.');
  process.exit(0);
}

const pool = new Pool({
  connectionString,
  ssl: { rejectUnauthorized: false }
});

(async () => {
  const client = await pool.connect();
  try {
    for (const c of countries) {
      await client.query(
        'INSERT INTO countries (code, name, members, points) VALUES ($1, $2, 0, 0) ON CONFLICT (code) DO NOTHING',
        [c.code, c.name]
      );
    }
    const res = await client.query('SELECT COUNT(*) as count FROM countries');
    console.log(`Total countries in Supabase: ${res.rows[0].count}`);
  } finally {
    client.release();
    await pool.end();
  }
})();
