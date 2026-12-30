import { test, describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { checkSync, syncFiles, TARGETS } from '../src/syncer.js';
import { detectWorkspace } from '../src/detector.js';
import { generateMasterTemplate } from '../src/template.js';

const cli = fileURLToPath(new URL('../bin/cli.js', import.meta.url));

describe('command line and check', () => {
  let tmpDir;
  const file = (name) => path.join(tmpDir, name);
  const run = (...args) => {
    const { status, stdout, stderr } = spawnSync(process.execPath, [cli, ...args], { cwd: tmpDir, encoding: 'utf8' });
    return { status, stdout, stderr };
  };

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'agentrules-cli-'));
    fs.writeFileSync(file('AGENT_RULES.md'), '# Rules\n- Rule 1\n');
  });

  afterEach(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  test('an unknown target fails instead of passing the check', () => {
    for (const command of ['check', 'sync', 'init']) {
      const { status, stderr } = run(command, '--targets=claude,cursr');
      assert.strictEqual(status, 1, command);
      assert.match(stderr, /Unknown target: cursr/);
    }
    assert.strictEqual(fs.existsSync(file('CLAUDE.md')), false);
  });

  test('an empty target list fails', () => {
    assert.strictEqual(run('check', '--targets=').status, 1);
    assert.strictEqual(run('sync', '--targets').status, 1);
  });

  test('--targets takes its list after a space', () => {
    const { status } = run('sync', '--targets', 'claude, GEMINI');
    assert.strictEqual(status, 0);
    assert.ok(fs.existsSync(file('CLAUDE.md')));
    assert.ok(fs.existsSync(file('GEMINI.md')));
    assert.strictEqual(fs.existsSync(file('AGENTS.md')), false);
  });

  test('a trailing comma in --targets is still accepted', () => {
    assert.strictEqual(run('sync', '--targets=claude,').status, 0);
  });

  test('--check runs the check and never writes', () => {
    for (const args of [['--check'], ['sync', '--check']]) {
      const { status, stderr } = run(...args);
      assert.strictEqual(status, 1);
      assert.match(stderr, /out of sync/);
      assert.strictEqual(fs.existsSync(file('CLAUDE.md')), false);
    }
    run('sync');
    assert.strictEqual(run('--check').status, 0);
  });

  test('unknown commands, options and extra arguments fail', () => {
    for (const [args, message] of [
      [['chekc'], /Unknown command: chekc/],
      [['sync', '--target=claude'], /Unknown option: --target=claude/],
      [['sync', 'claude'], /Unexpected argument: claude/]
    ]) {
      const { status, stderr } = run(...args);
      assert.strictEqual(status, 1);
      assert.match(stderr, message);
    }
    assert.strictEqual(fs.existsSync(file('CLAUDE.md')), false);
  });

  test('--help shows help and does not run the command', () => {
    for (const args of [[], ['help'], ['--help'], ['-h'], ['sync', '--help']]) {
      const { status, stdout } = run(...args);
      assert.strictEqual(status, 0);
      assert.match(stdout, /USAGE/);
    }
    assert.strictEqual(fs.existsSync(file('CLAUDE.md')), false);
  });

  test('printed commands use the published package name', () => {
    const outputs = [run('help').stdout, run('check').stderr, run('init').stdout, run('init', '--force').stdout];
    fs.rmSync(file('AGENT_RULES.md'));
    outputs.push(run('sync').stderr);
    for (const output of outputs) {
      assert.match(output, /npx @vjymisal0\/agentrules/);
      assert.doesNotMatch(output, /npx agentrules/);
    }
  });

  test('a file system error is one line, not a stack trace', () => {
    fs.mkdirSync(file('CLAUDE.md'));
    const { status, stderr } = run('check');
    assert.strictEqual(status, 1);
    assert.match(stderr, /EISDIR/);
    assert.doesNotMatch(stderr, /\n\s+at /);
  });

  test('Windows line endings are not drift', () => {
    syncFiles(tmpDir);
    for (const name of ['AGENT_RULES.md', ...Object.values(TARGETS).map((target) => target.file)]) {
      fs.writeFileSync(file(name), fs.readFileSync(file(name), 'utf8').replace(/\n/g, '\r\n'));
    }
    assert.deepStrictEqual(checkSync(tmpDir), { inSync: true, diffs: [] });
    fs.writeFileSync(file('AGENT_RULES.md'), '# Rules\n- Rule 1\n');
    assert.strictEqual(checkSync(tmpDir).inSync, true);
  });

  test('checkSync does not pass a target it does not know', () => {
    syncFiles(tmpDir);
    for (const key of ['cursr', 'constructor']) {
      const { inSync, diffs } = checkSync(tmpDir, ['claude', key]);
      assert.strictEqual(inSync, false);
      assert.deepStrictEqual(diffs, [{ key, file: key, reason: 'Unknown target' }]);
    }
  });
});

describe('generated AGENT_RULES.md', () => {
  const generate = (files) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'agentrules-template-'));
    try {
      for (const [name, text] of Object.entries(files)) fs.writeFileSync(path.join(dir, name), text);
      const { result, pkg } = detectWorkspace(dir);
      return generateMasterTemplate(result, pkg);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  };

  test('names commands that exist for each toolchain', () => {
    const go = generate({ 'go.mod': 'module example' });
    for (const command of ['go mod download', 'go build ./...', 'go test ./...']) assert.ok(go.includes(`\`${command}\``), command);
    const rust = generate({ 'Cargo.toml': '[package]' });
    for (const command of ['cargo fetch', 'cargo build', 'cargo test']) assert.ok(rust.includes(`\`${command}\``), command);
    const python = generate({ 'requirements.txt': 'pytest' });
    assert.doesNotMatch(python, /pip\/poetry (install|run|test)/);
    assert.match(python, /`pip install -r requirements\.txt` or `poetry install`/);
  });

  test('runs the test script with Bun, not the test runner built into Bun', () => {
    const text = generate({ 'bun.lock': '', 'package.json': '{"devDependencies":{"vitest":"5.0.0"}}' });
    assert.ok(text.includes('`bun run test`'));
  });

  test('marks build and lint scripts that package.json does not have', () => {
    const without = generate({ 'package.json': '{"devDependencies":{"eslint":"9.0.0"}}' });
    assert.ok(without.includes('`npm run build` (configure if needed)'));
    assert.ok(without.includes('`npm run lint` (configure if needed)'));
    const withScripts = generate({ 'package.json': '{"scripts":{"build":"b","lint":"l"},"devDependencies":{"eslint":"9.0.0"}}' });
    assert.ok(withScripts.includes('`npm run build`\n'));
    assert.ok(withScripts.includes('`npm run lint`\n'));
  });

  test('links to this repository and names the published package', () => {
    const text = generate({});
    assert.ok(text.includes('https://github.com/vjymisal0/agentrules'));
    assert.ok(text.includes("'npx @vjymisal0/agentrules sync'"));
  });
});
