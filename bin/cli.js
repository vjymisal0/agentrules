#!/usr/bin/env node

import fs from 'node:fs';
import path from 'node:path';
import { detectWorkspace } from '../src/detector.js';
import { generateMasterTemplate } from '../src/template.js';
import { TARGETS, syncFiles, checkSync } from '../src/syncer.js';

const args = process.argv.slice(2);
const COMMANDS = ['init', 'sync', 'check', 'status', 'help'];

const banner = `
   \x1b[36m╭────────────────────────────────────────╮\x1b[0m
   \x1b[36m│\x1b[0m   🤖 \x1b[1magentrules\x1b[0m - Universal AI Context   \x1b[36m│\x1b[0m
   \x1b[36m│\x1b[0m   Sync Cursor, Claude, Copilot & more  \x1b[36m│\x1b[0m
   \x1b[36m╰────────────────────────────────────────╯\x1b[0m
`;

function fail(message) {
  console.error(`\x1b[31m✖ Error:\x1b[0m ${message}`);
  console.error('Run \x1b[1mnpx @vjymisal0/agentrules help\x1b[0m to see the commands and options.');
  process.exit(1);
}

/** Refuses anything it does not know, so a typing mistake cannot pass a CI check. */
function parseArgs() {
  const words = [];
  let targets = Object.keys(TARGETS);
  let checkOnly = false;

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === '-h' || arg === '--help') return { command: 'help', targets };
    if (arg === '--check') {
      checkOnly = true;
    } else if (arg === '--targets' || arg.startsWith('--targets=')) {
      const list = arg === '--targets' ? args[++i] ?? '' : arg.slice('--targets='.length);
      targets = list.split(',').map(t => t.trim().toLowerCase()).filter(Boolean);
      const known = Object.keys(TARGETS).join(', ');
      if (targets.length === 0) fail(`--targets needs at least one of: ${known}`);
      const unknown = targets.filter(t => !Object.hasOwn(TARGETS, t));
      if (unknown.length > 0) fail(`Unknown target: ${unknown.join(', ')}. Use: ${known}`);
    } else if (arg.startsWith('-') && arg !== '--force') {
      fail(`Unknown option: ${arg}`);
    } else if (arg !== '--force') {
      words.push(arg);
    }
  }

  const command = words[0] ?? (checkOnly ? 'check' : 'help');
  if (!COMMANDS.includes(command)) fail(`Unknown command: ${command}`);
  if (words.length > 1) fail(`Unexpected argument: ${words[1]}`);
  if (checkOnly && command !== 'check' && command !== 'sync') fail(`--check does not work with ${command}`);
  return { command: checkOnly ? 'check' : command, targets };
}

function showHelp() {
  console.log(banner);
  console.log(`\x1b[1mUSAGE:\x1b[0m
  $ npx @vjymisal0/agentrules <command> [options]

\x1b[1mCOMMANDS:\x1b[0m
  \x1b[32minit\x1b[0m      Analyze workspace & create/update master AGENT_RULES.md
  \x1b[32msync\x1b[0m      Sync AGENT_RULES.md across all AI configuration files
  \x1b[32mcheck\x1b[0m     Verify that all AI files are in sync with AGENT_RULES.md (for CI/CD)
  \x1b[32mstatus\x1b[0m    Inspect detected workspace metadata and existing AI rules
  \x1b[32mhelp\x1b[0m      Display this help documentation

\x1b[1mOPTIONS:\x1b[0m
  --targets=<list>   Comma-separated list of targets (claude,cursor,copilot,gemini,windsurf,agents)
  --check            Same as the check command. "sync --check" checks and writes nothing
  --force            Overwrite existing master AGENT_RULES.md if running init
  -h, --help         Display this help documentation
  -v, --version      Show agentrules version

\x1b[1mEXAMPLES:\x1b[0m
  $ npx @vjymisal0/agentrules init
  $ npx @vjymisal0/agentrules sync
  $ npx @vjymisal0/agentrules sync --targets=claude,cursor
  $ npx @vjymisal0/agentrules check
`);
}

async function run() {
  if (args.includes('-v') || args.includes('--version')) {
    const pkg = JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
    console.log(`agentrules v${pkg.version}`);
    process.exit(0);
  }

  const rootDir = process.cwd();

  const { command, targets: requestedTargets } = parseArgs();

  switch (command) {
    case 'init': {
      console.log(banner);
      console.log('🔍 Analyzing workspace architecture...');
      const { result, pkg } = detectWorkspace(rootDir);

      console.log(`  • Package Manager : \x1b[33m${result.packageManager}\x1b[0m`);
      console.log(`  • Languages       : \x1b[33m${result.languages.join(', ') || 'General'}\x1b[0m`);
      console.log(`  • Frameworks      : \x1b[33m${result.frameworks.join(', ') || 'None detected'}\x1b[0m`);
      console.log(`  • Test Runner     : \x1b[33m${result.testRunner || 'None detected'}\x1b[0m`);

      const masterPath = path.join(rootDir, 'AGENT_RULES.md');
      const force = args.includes('--force');

      if (fs.existsSync(masterPath) && !force) {
        console.log(`\n\x1b[33m⚠️  AGENT_RULES.md already exists at ${masterPath}.\x1b[0m`);
        console.log('   Run with \x1b[1m--force\x1b[0m to regenerate, or run \x1b[1mnpx @vjymisal0/agentrules sync\x1b[0m to distribute.');
      } else {
        const template = generateMasterTemplate(result, pkg);
        fs.writeFileSync(masterPath, template, 'utf8');
        console.log(`\n\x1b[32m✔ Successfully created master AGENT_RULES.md!\x1b[0m`);
      }

      console.log('\n🔄 Automatically syncing to supported AI targets...');
      const { written } = syncFiles(rootDir, requestedTargets);
      for (const item of written) {
        console.log(`  \x1b[32m✓\x1b[0m Created/Updated \x1b[1m${item.path}\x1b[0m`);
      }

      console.log('\n\x1b[32m✨ Setup complete!\x1b[0m Edit \x1b[1mAGENT_RULES.md\x1b[0m and run \x1b[1mnpx @vjymisal0/agentrules sync\x1b[0m anytime.');
      break;
    }

    case 'sync': {
      console.log('🔄 Syncing AI assistant configurations from AGENT_RULES.md...');
      try {
        const { written } = syncFiles(rootDir, requestedTargets);
        for (const item of written) {
          console.log(`  \x1b[32m✓\x1b[0m Synced \x1b[1m${item.path}\x1b[0m`);
        }
        console.log(`\x1b[32m✔ Synchronized ${written.length} AI configurations.\x1b[0m`);
      } catch (err) {
        console.error(`\x1b[31m✖ Error:\x1b[0m ${err.message}`);
        process.exit(1);
      }
      break;
    }

    case 'check': {
      console.log('🔍 Checking if AI assistant rules are in sync with AGENT_RULES.md...');
      const { inSync, diffs } = checkSync(rootDir, requestedTargets);

      if (inSync) {
        console.log('\x1b[32m✔ All AI rule files are perfectly in sync with AGENT_RULES.md.\x1b[0m');
        process.exit(0);
      } else {
        console.error('\x1b[31m✖ AI rules are out of sync!\x1b[0m\n');
        for (const diff of diffs) {
          console.error(`  - \x1b[1m${diff.file}\x1b[0m: ${diff.reason}`);
        }
        console.error('\nRun \x1b[1mnpx @vjymisal0/agentrules sync\x1b[0m to resolve differences.');
        process.exit(1);
      }
      break;
    }

    case 'status': {
      console.log(banner);
      console.log('📋 Workspace Status:');
      const { result } = detectWorkspace(rootDir);
      console.log(`  • Package Manager : ${result.packageManager}`);
      console.log(`  • Languages       : ${result.languages.join(', ') || 'N/A'}`);
      console.log(`  • Frameworks      : ${result.frameworks.join(', ') || 'N/A'}`);
      console.log(`  • Test Runner     : ${result.testRunner || 'N/A'}`);

      console.log('\n🤖 Supported Targets Status:');
      for (const [key, target] of Object.entries(TARGETS)) {
        const filePath = path.join(rootDir, target.file);
        const exists = fs.existsSync(filePath);
        console.log(`  [${exists ? '\x1b[32mEXISTS\x1b[0m' : '\x1b[90mMISSING\x1b[0m'}] ${target.name.padEnd(26)} -> ${target.file}`);
      }
      break;
    }

    case 'help':
    default:
      showHelp();
      break;
  }
}

run().catch((err) => {
  console.error(`\x1b[31m✖ Error:\x1b[0m ${err.message}`);
  process.exit(1);
});
