import { describe, expect, it } from 'vitest';
import { Judge0ExecutionProvider } from './judge0Provider.js';

const SHOULD_RUN = process.env.RUN_JUDGE0_INTEGRATION === '1';
const BASE_URL = process.env.JUDGE0_API_URL || 'https://ce.judge0.com';

describe.skipIf(!SHOULD_RUN)('Judge0 CE live execution integration', () => {
  const provider = new Judge0ExecutionProvider({
    baseUrl: BASE_URL,
    apiKey: process.env.JUDGE0_API_KEY || '',
    apiHost: process.env.JUDGE0_API_HOST || '',
    authHeader: process.env.JUDGE0_AUTH_HEADER || 'X-Auth-Token',
    timeoutMs: 10_000,
    memoryLimitKb: 131_072,
  });

  const livePrograms = [
    {
      languageId: 'javascript',
      entryFile: 'main.js',
      code: 'const fs=require("node:fs"); console.log("js:" + fs.readFileSync(0,"utf8").trim());',
      stdin: 'ok',
      expectSub: 'js:ok',
    },
    {
      languageId: 'typescript',
      entryFile: 'main.ts',
      code: 'const msg: string = "ts-ok"; console.log(msg);',
      stdin: '',
      expectSub: 'ts-ok',
    },
    {
      languageId: 'python',
      entryFile: 'main.py',
      code: 'import sys\nprint("py:" + sys.stdin.read().strip())',
      stdin: 'ok',
      expectSub: 'py:ok',
    },
    {
      languageId: 'java',
      entryFile: 'Main.java',
      code: 'import java.util.*; public class Main { public static void main(String[] a){ Scanner s=new Scanner(System.in); System.out.println("java:" + (s.hasNext()?s.next():"none")); }}',
      stdin: 'ok',
      expectSub: 'java:ok',
    },
    {
      languageId: 'c',
      entryFile: 'main.c',
      code: '#include <stdio.h>\nint main(void){ int x=0; scanf("%d", &x); printf("c:%d\\n", x+1); return 0; }',
      stdin: '41',
      expectSub: 'c:42',
    },
    {
      languageId: 'cpp',
      entryFile: 'main.cpp',
      code: '#include <iostream>\nint main(){ int x=0; std::cin >> x; std::cout << "cpp:" << x*2 << "\\n"; return 0; }',
      stdin: '21',
      expectSub: 'cpp:42',
    },
    {
      languageId: 'go',
      entryFile: 'main.go',
      code: 'package main\nimport "fmt"\nfunc main(){ fmt.Println("go:ok") }',
      stdin: '',
      expectSub: 'go:ok',
    },
    {
      languageId: 'sql',
      entryFile: 'query.sql',
      code: 'CREATE TABLE t(v TEXT); INSERT INTO t VALUES (\'sql:ok\'); SELECT v FROM t;',
      stdin: '',
      expectSub: 'sql:ok',
    },
  ];

  it('discovers Judge0 runtime languages cleanly', async () => {
    const status = await provider.getStatus();
    expect(status.configured).toBe(true);
    expect(status.supportedLanguages.length).toBeGreaterThan(0);
  });

  for (const prog of livePrograms) {
    it(`executes ${prog.languageId} live against ${BASE_URL}`, async () => {
      const res = await provider.executeWorkspace({
        profileId: 'live-test',
        languageId: prog.languageId,
        entryFile: prog.entryFile,
        stdin: prog.stdin,
        files: [{ path: prog.entryFile, isFolder: false, content: prog.code }],
      });
      expect(res.executionAvailable).toBe(true);
      expect(res.ok).toBe(true);
      expect(res.stdout).toContain(prog.expectSub);
    }, 30_000);
  }
});
