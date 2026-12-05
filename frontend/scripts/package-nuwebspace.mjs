import { cp, mkdir, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const frontend = fileURLToPath(new URL('../', import.meta.url))
const backend = path.join(frontend, '../backend')
const out = path.join(frontend, 'dist-nuwebspace')
const site = path.join(out, 'public_html/rose')
const privateDir = path.join(out, 'rose-private')

await cp(path.join(frontend, 'dist'), site, { recursive: true })
await mkdir(path.join(site, 'api/includes'), { recursive: true })
await mkdir(path.join(privateDir, 'config'), { recursive: true })
await cp(path.join(backend, 'src'), path.join(privateDir, 'src'), { recursive: true })
await cp(path.join(backend, 'public/api'), path.join(privateDir, 'public/api'), { recursive: true })
await cp(path.join(backend, 'config/emailjs-reminders.example.php'),
  path.join(privateDir, 'config/emailjs-reminders.example.php'))
await writeFile(path.join(site, 'api/includes/.htaccess'), 'Require all denied\n')

for (const name of ['bookings', 'events', 'staff', 'reminders']) {
  const entry = `<?php
declare(strict_types=1);
define('ROSE_HOSTED_DATABASE', __DIR__ . '/includes/database.php');
require dirname(__DIR__, 3) . '/rose-private/public/api/${name}.php';
`
  await writeFile(path.join(site, 'api', name + '.php'), entry)
}
