export interface LanguageStarterTemplate {
  languageId: string;
  filename: string;
  title: string;
  description: string;
  sampleStdin: string;
  code: string;
}

export const LANGUAGE_STARTER_TEMPLATES: Record<string, LanguageStarterTemplate> = {
  javascript: {
    languageId: 'javascript',
    filename: 'main.js',
    title: 'Array & Frequency Counter (Node.js)',
    description: 'Reads optional numbers from stdin or runs a default frequency analysis in Node.js.',
    sampleStdin: '10 20 10 30 20 10',
    code: `const fs = require('node:fs');

function topFrequencies(numbers) {
  const counts = new Map();
  for (const num of numbers) {
    counts.set(num, (counts.get(num) ?? 0) + 1);
  }
  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1] || a[0] - b[0]);
}

const rawStdin = fs.readFileSync(0, 'utf8').trim();
const values = rawStdin
  ? rawStdin.split(/\\s+/).map(Number).filter((n) => !Number.isNaN(n))
  : [10, 20, 10, 30, 20, 10];

console.log('Input values:', values);
for (const [value, count] of topFrequencies(values)) {
  console.log(\`\${value} -> \${count}x\`);
}
`,
  },
  typescript: {
    languageId: 'typescript',
    filename: 'main.ts',
    title: 'Typed Task Scheduler (TypeScript)',
    description: 'Strongly-typed priority queue summary with TypeScript compilation checks.',
    sampleStdin: '',
    code: `interface ScheduledTask {
  id: string;
  priority: 'high' | 'medium' | 'low';
  durationMinutes: number;
}

function summarizeWorkload(tasks: ReadonlyArray<ScheduledTask>): Record<string, number> {
  return tasks.reduce<Record<string, number>>((acc, task) => {
    acc[task.priority] = (acc[task.priority] ?? 0) + task.durationMinutes;
    return acc;
  }, {});
}

const queue: ScheduledTask[] = [
  { id: 'compile-check', priority: 'high', durationMinutes: 15 },
  { id: 'write-tests', priority: 'medium', durationMinutes: 30 },
  { id: 'refactor-ui', priority: 'low', durationMinutes: 20 },
  { id: 'security-audit', priority: 'high', durationMinutes: 25 },
];

console.log('Workload by priority (mins):', JSON.stringify(summarizeWorkload(queue)));
`,
  },
  python: {
    languageId: 'python',
    filename: 'main.py',
    title: 'Binary Search & Stdin Parser (Python)',
    description: 'Reads optional numbers from stdin or runs binary search over a sorted list.',
    sampleStdin: '23',
    code: `import sys


def binary_search(nums: list[int], target: int) -> int:
    left, right = 0, len(nums) - 1
    while left <= right:
        mid = (left + right) // 2
        if nums[mid] == target:
            return mid
        if nums[mid] < target:
            left = mid + 1
        else:
            right = mid - 1
    return -1


def main() -> None:
    dataset = [2, 5, 8, 12, 16, 23, 38, 56, 72]
    raw = sys.stdin.read().strip()
    target = int(raw.split()[0]) if raw else 23
    index = binary_search(dataset, target)
    print(f"Dataset: {dataset}")
    print(f"Target {target} -> index {index}")


if __name__ == "__main__":
    main()
`,
  },
  java: {
    languageId: 'java',
    filename: 'Main.java',
    title: 'Fibonacci Memoization (Java)',
    description: 'Standard JVM entry point reading optional N from stdin and computing Fibonacci terms.',
    sampleStdin: '10',
    code: `import java.util.Scanner;

public class Main {
    private static long fibonacci(int n) {
        if (n <= 1) {
            return n;
        }
        long prev = 0;
        long curr = 1;
        for (int i = 2; i <= n; i++) {
            long next = prev + curr;
            prev = curr;
            curr = next;
        }
        return curr;
    }

    public static void main(String[] args) {
        int n = 10;
        try (Scanner scanner = new Scanner(System.in)) {
            if (scanner.hasNextInt()) {
                n = scanner.nextInt();
            }
        }
        System.out.println("fib(" + n + ") = " + fibonacci(n));
    }
}
`,
  },
  c: {
    languageId: 'c',
    filename: 'main.c',
    title: 'Array Statistics in C (GCC)',
    description: 'Computes sum, min, max, and average in ISO C with optional stdin count.',
    sampleStdin: '4 12 7 19 5',
    code: `#include <stdio.h>

int main(void) {
    int count = 0;
    int values[64];

    if (scanf("%d", &count) == 1 && count > 0 && count <= 64) {
        for (int i = 0; i < count; i++) {
            if (scanf("%d", &values[i]) != 1) {
                values[i] = 0;
            }
        }
    } else {
        int fallback[] = {12, 7, 19, 5};
        count = 4;
        for (int i = 0; i < count; i++) {
            values[i] = fallback[i];
        }
    }

    int sum = 0;
    int min = values[0];
    int max = values[0];
    for (int i = 0; i < count; i++) {
        sum += values[i];
        if (values[i] < min) min = values[i];
        if (values[i] > max) max = values[i];
    }

    printf("count=%d sum=%d min=%d max=%d avg=%.2f\\n",
           count, sum, min, max, (double)sum / count);
    return 0;
}
`,
  },
  cpp: {
    languageId: 'cpp',
    filename: 'main.cpp',
    title: 'Two-Sum Hash Lookup (C++20)',
    description: 'Finds pair indices adding up to a target using std::unordered_map.',
    sampleStdin: '9',
    code: `#include <iostream>
#include <unordered_map>
#include <vector>

int main() {
    std::vector<int> nums{2, 7, 11, 15};
    int target = 9;
    if (std::cin >> target) {
        // Use value read from stdin
    }

    std::unordered_map<int, int> seen;
    bool found = false;
    for (int i = 0; i < static_cast<int>(nums.size()); ++i) {
        int complement = target - nums[i];
        auto it = seen.find(complement);
        if (it != seen.end()) {
            std::cout << "Pair found for " << target << ": indices ["
                      << it->second << ", " << i << "]\\n";
            found = true;
            break;
        }
        seen[nums[i]] = i;
    }

    if (!found) {
        std::cout << "No two elements sum to " << target << "\\n";
    }
    return 0;
}
`,
  },
  go: {
    languageId: 'go',
    filename: 'main.go',
    title: 'Word Frequency Map (Go)',
    description: 'Counts word frequencies from stdin or a built-in sentence using sorted keys.',
    sampleStdin: 'go build go run go test',
    code: `package main

import (
\t"bufio"
\t"fmt"
\t"os"
\t"sort"
\t"strings"
)

func main() {
\tscanner := bufio.NewScanner(os.Stdin)
\tvar parts []string
\tfor scanner.Scan() {
\t\tparts = append(parts, scanner.Text())
\t}

\ttext := strings.TrimSpace(strings.Join(parts, " "))
\tif text == "" {
\t\ttext = "go build go run go test"
\t}

\tcounts := make(map[string]int)
\tfor _, word := range strings.Fields(text) {
\t\tcounts[word]++
\t}

\tkeys := make([]string, 0, len(counts))
\tfor k := range counts {
\t\tkeys = append(keys, k)
\t}
\tsort.Strings(keys)

\tfor _, k := range keys {
\t\tfmt.Printf("%s: %d\\n", k, counts[k])
\t}
}
`,
  },
  sql: {
    languageId: 'sql',
    filename: 'query.sql',
    title: 'Isolated Course Enrollment Query (SQLite)',
    description: 'Runs against a fresh ephemeral SQLite database on the execution runtime.',
    sampleStdin: '',
    code: `CREATE TABLE students (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL,
    track TEXT NOT NULL
);

CREATE TABLE submissions (
    id INTEGER PRIMARY KEY,
    student_id INTEGER NOT NULL,
    language TEXT NOT NULL,
    score INTEGER NOT NULL,
    FOREIGN KEY (student_id) REFERENCES students(id)
);

INSERT INTO students (id, name, track) VALUES
    (1, 'Asha Rao', 'Systems'),
    (2, 'Liam Chen', 'Algorithms'),
    (3, 'Maya Patel', 'Databases');

INSERT INTO submissions (student_id, language, score) VALUES
    (1, 'C++', 94),
    (1, 'Go', 89),
    (2, 'Python', 97),
    (3, 'SQL', 99);

SELECT
    s.name,
    s.track,
    COUNT(sub.id) AS total_runs,
    ROUND(AVG(sub.score), 1) AS avg_score
FROM students s
LEFT JOIN submissions sub ON sub.student_id = s.id
GROUP BY s.id, s.name, s.track
ORDER BY avg_score DESC;
`,
  },
  html: {
    languageId: 'html',
    filename: 'index.html',
    title: 'Interactive Card Layout (HTML5)',
    description: 'Renders live in the sandboxed browser Web Preview.',
    sampleStdin: '',
    code: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <style>
    body {
      font-family: system-ui, -apple-system, sans-serif;
      background: #0f172a;
      color: #f8fafc;
      padding: 24px;
      margin: 0;
    }
    .card {
      max-width: 420px;
      border-radius: 12px;
      border: 1px solid #334155;
      background: #1e293b;
      padding: 20px;
    }
    button {
      margin-top: 12px;
      border: 0;
      border-radius: 8px;
      background: #635bdb;
      color: #fff;
      padding: 8px 14px;
      font-weight: 600;
      cursor: pointer;
    }
  </style>
</head>
<body>
  <div class="card">
    <h2>CodeFlow Web Preview</h2>
    <p id="status">Interactive HTML + CSS + DOM preview ready.</p>
    <button id="btn" type="button">Test Click</button>
  </div>
  <script>
    let clicks = 0;
    document.getElementById('btn').addEventListener('click', () => {
      clicks += 1;
      document.getElementById('status').textContent = 'Clicked ' + clicks + ' time(s).';
      console.log('Preview button clicked:', clicks);
    });
  </script>
</body>
</html>
`,
  },
  css: {
    languageId: 'css',
    filename: 'styles.css',
    title: 'Responsive Grid Styling (CSS3)',
    description: 'Styles preview components cleanly inside the Web Preview sandbox.',
    sampleStdin: '',
    code: `:root {
  --surface: #0f172a;
  --card: #1e293b;
  --accent: #635bdb;
  --text: #f8fafc;
}

body {
  margin: 0;
  padding: 24px;
  font-family: system-ui, -apple-system, sans-serif;
  background: radial-gradient(circle at top right, #1e1b4b, var(--surface));
  color: var(--text);
}

.card, main {
  border-radius: 14px;
  border: 1px solid rgba(148, 163, 184, 0.25);
  background: var(--card);
  padding: 20px;
  box-shadow: 0 12px 30px rgba(15, 23, 42, 0.45);
}

h1, h2 {
  color: #a5b4fc;
  margin-top: 0;
}
`,
  },
  rust: {
    languageId: 'rust',
    filename: 'main.rs',
    title: 'Slice Iterator Sum (Rust)',
    description: 'Computes even squares with Rust iterators.',
    sampleStdin: '',
    code: `fn main() {
    let numbers = [1, 2, 3, 4, 5, 6];
    let even_squares_sum: i32 = numbers
        .iter()
        .filter(|&&n| n % 2 == 0)
        .map(|n| n * n)
        .sum();
    println!("Sum of even squares: {}", even_squares_sum);
}
`,
  },
  csharp: {
    languageId: 'csharp',
    filename: 'Program.cs',
    title: 'LINQ Squares (C#)',
    description: 'Standard console entrypoint with System.Linq.',
    sampleStdin: '',
    code: `using System;
using System.Linq;

public class Program
{
    public static void Main()
    {
        int[] values = { 2, 4, 6, 8 };
        int sum = values.Select(v => v * v).Sum();
        Console.WriteLine($"Sum of squares: {sum}");
    }
}
`,
  },
  php: {
    languageId: 'php',
    filename: 'index.php',
    title: 'Associative Summary (PHP 8)',
    description: 'CLI PHP snippet.',
    sampleStdin: '',
    code: `<?php
$scores = ['Alice' => 92, 'Bob' => 88, 'Cara' => 95];
arsort($scores);
foreach ($scores as $student => $score) {
    echo "$student: $score\\n";
}
`,
  },
  ruby: {
    languageId: 'ruby',
    filename: 'main.rb',
    title: 'Enumerable Histogram (Ruby)',
    description: 'Builds a histogram with tally.',
    sampleStdin: '',
    code: `words = %w[ruby code flow ruby learn code]
puts words.tally.sort_by { |word, _count| word }.to_h
`,
  },
  kotlin: {
    languageId: 'kotlin',
    filename: 'Main.kt',
    title: 'Sequence Filter (Kotlin)',
    description: 'Kotlin main function.',
    sampleStdin: '',
    code: `fun main() {
    val nums = listOf(3, 6, 9, 12, 15)
    println("Doubled: " + nums.map { it * 2 })
}
`,
  },
  swift: {
    languageId: 'swift',
    filename: 'main.swift',
    title: 'Collection Reduce (Swift)',
    description: 'Swift CLI snippet.',
    sampleStdin: '',
    code: `let nums = [5, 10, 15, 20]
let total = nums.reduce(0, +)
print("Total = \\(total)")
`,
  },
  dart: {
    languageId: 'dart',
    filename: 'main.dart',
    title: 'List Mapping (Dart)',
    description: 'Dart CLI snippet.',
    sampleStdin: '',
    code: `void main() {
  final values = [1, 3, 5, 7];
  print('Squares: \${values.map((v) => v * v).toList()}');
}
`,
  },
  bash: {
    languageId: 'bash',
    filename: 'script.sh',
    title: 'Shell Loop (Bash)',
    description: 'Processes lines from stdin or defaults.',
    sampleStdin: 'alpha\nbeta\ngamma',
    code: `#!/usr/bin/env bash
set -euo pipefail
for item in alpha beta gamma; do
  echo "item: $item"
done
`,
  },
  shell: {
    languageId: 'shell',
    filename: 'script.sh',
    title: 'POSIX Shell Example',
    description: 'Portable sh script.',
    sampleStdin: '',
    code: `#!/bin/sh
echo "POSIX shell ready"
`,
  },
  json: {
    languageId: 'json',
    filename: 'data.json',
    title: 'Configuration Document (JSON)',
    description: 'Structured JSON data validated in Monaco Editor.',
    sampleStdin: '',
    code: `{\n  "platform": "CodeFlow AI",\n  "multiLanguage": true,\n  "runtimes": ["javascript", "typescript", "python", "java", "c", "cpp", "go", "sql"]\n}\n`,
  },
  yaml: {
    languageId: 'yaml',
    filename: 'config.yaml',
    title: 'Workspace Spec (YAML)',
    description: 'Structured YAML config validated in Monaco Editor.',
    sampleStdin: '',
    code: `service: codeflow-ai\nruntimes:\n  - python\n  - java\n  - go\n  - sql\n`,
  },
  markdown: {
    languageId: 'markdown',
    filename: 'README.md',
    title: 'Notes Preview (Markdown)',
    description: 'Live rendered in the browser Web Preview tab.',
    sampleStdin: '',
    code: `# CodeFlow AI Workspace\n\nSwitch to the **Web Preview** tab after clicking **Run Code** to render Markdown notes.\n\n- Supports multi-language workspaces\n- Persists sessions in Supabase\n`,
  },
};

export function getLanguageStarter(languageId: string): LanguageStarterTemplate {
  const key = languageId.trim().toLowerCase();
  if (LANGUAGE_STARTER_TEMPLATES[key]) {
    return LANGUAGE_STARTER_TEMPLATES[key];
  }
  return {
    languageId: key || 'plaintext',
    filename: 'main.txt',
    title: `Starter (${languageId})`,
    description: `Starter file for ${languageId}.`,
    sampleStdin: '',
    code: `// ${languageId} starter\n`,
  };
}

export function matchesAnyLanguageStarter(code: string): boolean {
  const trimmed = code.trim();
  if (!trimmed) return true;
  return Object.values(LANGUAGE_STARTER_TEMPLATES).some(
    (tpl) => tpl.code.trim() === trimmed
  );
}
