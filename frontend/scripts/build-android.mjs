import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
const production = process.argv.includes('--production');
function run(command, args, options = {}) {
  const result = spawnSync(command, args, { stdio: 'inherit', windowsHide: true, ...options });
  if (result.status !== 0) process.exit(result.status ?? 1);
}
run(process.execPath, ['node_modules/typescript/bin/tsc', '-b']);
if (production)
  run(process.execPath, ['--experimental-strip-types', 'scripts/check-production.mjs']);
run(process.execPath, [
  'node_modules/vite/bin/vite.js',
  'build',
  '--mode',
  production ? 'production' : 'development',
]);
run(process.execPath, ['node_modules/@capacitor/cli/bin/capacitor', 'sync', 'android'], {
  env: { ...process.env, DINEFLOW_NATIVE_DEV: production ? 'false' : 'true' },
});
// Invoke the checked-in wrapper directly. Windows batch loses Vietnamese path characters.
const java = process.env.JAVA_HOME
  ? resolve(process.env.JAVA_HOME, 'bin', process.platform === 'win32' ? 'java.exe' : 'java')
  : 'java';
run(
  java,
  [
    '-Dfile.encoding=UTF-8',
    '-classpath',
    'gradle/wrapper/gradle-wrapper.jar',
    'org.gradle.wrapper.GradleWrapperMain',
    production ? 'assembleRelease' : 'assembleDebug',
  ],
  { cwd: resolve('android') },
);
console.log(
  production
    ? 'Release APK chưa ký: android/app/build/outputs/apk/release/'
    : 'APK thử nghiệm: android/app/build/outputs/apk/debug/app-debug.apk',
);
