import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

function run(cmd) {
  execSync(cmd, { stdio: 'inherit' });
}

// Optional: pass --no-bump to redeploy the same version (e.g. first-time retry)
const skipBump = process.argv.includes('--no-bump');
if (!skipBump) {
  run('npm version patch --no-git-tag-version');
}

const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
console.log(`\n🚀 Deploying Meadowfall v${pkg.version} to Vercel...\n`);

run('npm run build');
run('npx vercel --prod --yes');

console.log(`\n✅ Released Meadowfall v${pkg.version}!\n`);
