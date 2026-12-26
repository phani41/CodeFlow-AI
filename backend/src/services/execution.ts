import { spawn } from 'node:child_process';
import { instrumentJavaScript } from './instrument.js';
import type { ExecutionResult } from '../types.js';

const MAX_RESPONSE = 1_000_000;
export async function executeJavaScript(code: string, input: unknown[] = []): Promise<ExecutionResult> {
  if (code.length > 50_000) throw new Error('Code exceeds the 50 KB limit.');
  let instrumented: string;
  try { instrumented = instrumentJavaScript(code); }
  catch (error) { throw Object.assign(new Error(error instanceof Error ? error.message : 'JavaScript parse error.'), { status: 400 }); }
  const image = process.env.EXECUTION_IMAGE || 'codeflow-runner:local';
  const timeoutMs = Math.min(Math.max(Number(process.env.EXECUTION_TIMEOUT_MS || 3000), 500), 10_000);
  const args = ['run', '--rm', '-i', '--network', 'none', '--memory', '64m', '--memory-swap', '64m', '--cpus', '0.5', '--pids-limit', '32', '--read-only', '--tmpfs', '/tmp:rw,noexec,nosuid,size=8m', '--cap-drop', 'ALL', '--security-opt', 'no-new-privileges', '--user', '10001:10001', image];
  return new Promise((resolve, reject) => {
    const child = spawn('docker', args, { stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true });
    let stdout = ''; let stderr = ''; let settled = false;
    const finish = (fn: () => void) => { if (settled) return; settled = true; clearTimeout(timer); fn(); };
    const timer = setTimeout(() => { child.kill(); finish(() => reject(new Error('Execution exceeded the wall-clock limit.'))); }, timeoutMs + 1500);
    child.stdout.on('data', (part: Buffer) => { stdout += part.toString(); if (stdout.length > MAX_RESPONSE) { child.kill(); finish(() => reject(new Error('Execution output exceeded the response limit.'))); } });
    child.stderr.on('data', (part: Buffer) => { stderr = (stderr + part.toString()).slice(-2000); });
    child.on('error', (error) => finish(() => reject(new Error(`Docker execution is unavailable: ${error.message}`))));
    child.on('close', (exitCode) => finish(() => {
      try {
        const result = JSON.parse(stdout) as ExecutionResult;
        if (exitCode !== 0 && !result.error) result.error = stderr || `Runner exited with status ${exitCode}.`;
        resolve(result);
      } catch { reject(new Error(stderr || 'Execution runner returned an invalid response. Build the CodeFlow runner image first.')); }
    }));
    child.stdin.end(JSON.stringify({ code: instrumented, input, timeoutMs: Math.min(timeoutMs, 2500) }));
  });
}
