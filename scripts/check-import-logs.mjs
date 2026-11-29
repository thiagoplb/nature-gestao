#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const MAX_LOG_BYTES = 64 * 1024 * 1024;

function parseArguments(argv) {
  const options = {
    importId: null,
    events: [],
    logFile: null,
    requireReason: false,
  };

  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    if (argument === '--import-id') {
      options.importId = argv[(index += 1)];
    } else if (argument === '--event') {
      options.events.push(argv[(index += 1)]);
    } else if (argument === '--log-file') {
      options.logFile = argv[(index += 1)];
    } else if (argument === '--require-reason') {
      options.requireReason = true;
    } else {
      throw new Error(`unknown argument: ${argument}`);
    }
  }

  if (!options.importId) {
    throw new Error('--import-id is required');
  }

  return options;
}

function readLogs(logFile) {
  if (logFile) {
    return readFileSync(resolve(ROOT, logFile), 'utf8');
  }

  return execFileSync('docker', ['compose', 'logs', 'app'], {
    cwd: ROOT,
    encoding: 'utf8',
    maxBuffer: MAX_LOG_BYTES,
  });
}

function entriesForImport(text, importId) {
  const entries = [];

  for (const rawLine of text.split(/\r?\n/)) {
    const start = rawLine.indexOf('{');
    if (start === -1) {
      continue;
    }

    let entry;
    try {
      entry = JSON.parse(rawLine.slice(start));
    } catch {
      continue;
    }

    if (entry.import_id === importId) {
      entries.push(entry);
    }
  }

  return entries;
}

function countByEvent(entries) {
  const counts = {};

  for (const entry of entries) {
    counts[entry.event] = (counts[entry.event] ?? 0) + 1;
  }

  return counts;
}

function main() {
  const options = parseArguments(process.argv.slice(2));
  const entries = entriesForImport(readLogs(options.logFile), options.importId);
  const eventCounts = countByEvent(entries);
  const missingEvents = options.events.filter(
    (event) => !(event in eventCounts),
  );
  const failedWithoutReason = options.requireReason
    ? entries.filter(
        (entry) => entry.event === 'import.failed' && !entry.reason,
      ).length
    : 0;

  console.log(
    JSON.stringify(
      {
        import_id: options.importId,
        entries: entries.length,
        event_counts: eventCounts,
        missing_events: missingEvents,
        failed_without_reason: failedWithoutReason,
      },
      null,
      2,
    ),
  );

  if (missingEvents.length > 0 || failedWithoutReason > 0) {
    process.exitCode = 1;
  }
}

main();
