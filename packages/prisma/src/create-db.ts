import pg from 'pg'

const adminUrl = process.env.PG_ADMIN_URL ?? 'postgresql://postgres:postgres@localhost:5432/postgres'
const names = ['yanglao', 'yanglao_test']

const client = new pg.Client({ connectionString: adminUrl })
await client.connect()
for (const name of names) {
  const found = await client.query('select 1 from pg_database where datname = $1', [name])
  if (found.rowCount === 0) {
    await client.query(`create database "${name}"`)
    console.log(`created database ${name}`)
  } else {
    console.log(`database ${name} exists`)
  }
}
await client.end()
