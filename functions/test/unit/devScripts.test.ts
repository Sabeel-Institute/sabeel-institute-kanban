import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * THE DEV SCRIPTS STOP ONLY WHAT THEY STARTED.
 *
 * Several checkouts and sessions share one machine. `dev.sh stop` freed Metro's
 * 8081 and idb's 10882 by port and ran `pkill -9 -f idb_companion`, which
 * killed other sessions' Metro and simulator driver mid-run; `e2e.sh` left its
 * web server running after every run, because its last line `exec`ed firebase
 * and took the EXIT trap with it. Both now record what they start, by pid or
 * process group, and signal only that, through `scripts/lib/procs.sh`.
 *
 * No suite runs these scripts end to end (e2e.sh checks its own cleanup on
 * every CI run), so this holds the shape that makes the behaviour possible.
 *
 * Paths resolve from the functions workspace, vitest's cwd here.
 */

const read = (file: string) => readFileSync(resolve('..', file), 'utf8');
/** The script without its comments, which explain the rules by naming them. */
const code = (file: string) =>
  read(file)
    .split('\n')
    .filter((line) => !/^\s*#/.test(line))
    .join('\n');

const SCRIPTS = ['scripts/dev.sh', 'scripts/e2e.sh', 'scripts/lib/procs.sh'];

describe('no script stops a process by name', () => {
  it.each(SCRIPTS)('%s matches no process by pattern', (file) => {
    expect(code(file)).not.toMatch(/\b(pkill|killall)\b|\bpgrep\s+(-\w*\s+)*-\w*f/);
  });

  it.each(['scripts/dev.sh', 'scripts/e2e.sh'])('%s signals only through procs.sh', (file) => {
    // Every kill goes through `terminate`, which is given recorded pids.
    expect(code(file)).not.toMatch(/(^|[;&|\s])kill\s/m);
    expect(code(file)).toMatch(/^\. .*lib\/procs\.sh"?$/m);
  });
});

describe('e2e.sh leaves nothing running', () => {
  const e2e = code('scripts/e2e.sh');

  it('runs firebase as a child, so its EXIT trap survives', () => {
    expect(e2e).not.toMatch(/\bexec\s+firebase\b/);
    expect(e2e).toMatch(/trap cleanup EXIT/);
  });

  it('stops the server it started, and the whole tree under it', () => {
    expect(e2e).toMatch(/exec npx expo start --web/);
    expect(e2e).toMatch(/WEB_PID=\$!/);
    expect(e2e).toMatch(/pid_tree "\$WEB_PID"/);
  });
});

describe('dev.sh stop', () => {
  const dev = code('scripts/dev.sh');

  it('starts every long-lived job through launch, which records its group', () => {
    expect(dev).not.toMatch(/\bnohup\b(?![^\n]*"\$@")/);
    expect(dev).not.toMatch(/\bdisown\b(?![^\n]*"\$pid")/);
    expect(dev).toMatch(/set -m/);
    expect(dev).toMatch(/>>\s*"\$PIDS_FILE"/);
  });
});

describe('dev.sh ios on Linux', () => {
  // The `ios)` branch, up to the next `e2e)`.
  const ios = code('scripts/dev.sh').split(/^\s+ios\)/m)[1]!.split(/^\s+e2e\)/m)[0]!;

  it('checks the machine before anything starts: a low inotify limit kills the emulators and Metro with EMFILE once the phone boots', () => {
    const doctor = ios.indexOf('iphone-linux doctor');
    expect(doctor).toBeGreaterThan(-1);
    expect(doctor).toBeLessThan(ios.indexOf('npm run emulators'));
    expect(doctor).toBeLessThan(ios.indexOf('npm run dev:web'));
  });

  it('stops after the stack is up, before Xcode is asked for anything', () => {
    const linux = ios.indexOf('"$(uname)" = Linux ]; then\n      echo');
    expect(linux).toBeGreaterThan(ios.indexOf('npm run seed'));
    expect(linux).toBeGreaterThan(ios.indexOf('expo start --port 8081'));
    expect(linux).toBeLessThan(ios.indexOf('xcrun'));
    expect(ios.slice(linux, ios.indexOf('xcrun'))).toMatch(/exit 0/);
  });
});
