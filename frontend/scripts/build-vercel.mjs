import { spawnSync } from 'node:child_process';
function run(args) {
  const result = spawnSync(process.execPath, args, { stdio: 'inherit', windowsHide: true });
  if (result.status !== 0) process.exit(result.status ?? 1);
}
// Preview is for reviewing the UI. Missing APIs still fail closed at runtime.
// Unknown environments keep the stricter production path.
console.log(
  'Vercel target:',
  process.env.VERCEL_ENV ?? 'không xác định — áp dụng kiểm tra production',
);
if (process.env.VERCEL_ENV === 'preview') {
  console.log(
    'Vercel Preview: build giao diện để review. Nếu chưa có VITE_API_URL, nghiệp vụ sẽ báo chưa cấu hình API.',
  );
} else {
  run(['--experimental-strip-types', 'scripts/check-production.mjs']);
}
run(['node_modules/typescript/bin/tsc', '-b']);
run(['node_modules/vite/bin/vite.js', 'build']);
