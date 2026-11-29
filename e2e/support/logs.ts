import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';

export interface ImportLogCheck {
  import_id: string;
  entries: number;
  event_counts: Record<string, number>;
  missing_events: string[];
  failed_without_reason: number;
}

const SCRIPT = resolve(__dirname, '..', '..', 'scripts', 'check-import-logs.mjs');
const PROJECT_ROOT = resolve(__dirname, '..', '..');

export function checkImportLogs(
  importId: string,
  events: string[],
  requireReason = false,
): ImportLogCheck {
  const args = [SCRIPT, '--import-id', importId];
  for (const event of events) {
    args.push('--event', event);
  }
  if (requireReason) {
    args.push('--require-reason');
  }

  const savedLog = process.env.COMPOSE_APP_LOG;
  if (savedLog) {
    args.push('--log-file', savedLog);
  }

  const result = spawnSync(process.execPath, args, {
    cwd: PROJECT_ROOT,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  });

  if (result.stdout && result.stdout.trim() !== '') {
    return JSON.parse(result.stdout) as ImportLogCheck;
  }

  throw new Error(
    `log check failed: ${result.stderr || `exit code ${result.status}`}`,
  );
}
