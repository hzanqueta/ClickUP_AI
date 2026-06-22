// build.js — esbuild bundler for ClickUp AI Obsidian Plugin
// Usage: node build.js [--watch]
const { execSync, spawn } = require('child_process');
const watch = process.argv.includes('--watch');

const args = [
  'esbuild', 'src/main.js',
  '--bundle',
  '--platform=node',
  '--target=es2020',
  '--format=cjs',
  '--external:obsidian',
  '--alias:xlsx=./node_modules/xlsx/dist/xlsx.mini.min.js',
  '--outfile=main.js',
  '--log-level=info',
];

if (watch) {
  args.push('--watch');
  const proc = spawn('npx', args, { stdio: 'inherit', shell: true });
  proc.on('close', code => process.exit(code));
} else {
  try {
    execSync('npx ' + args.join(' '), { stdio: 'inherit' });
    console.log('✔ Build complete → main.js');
  } catch(e) { process.exit(1); }
}
