import { describe, expect, it } from 'vitest';
import { buildWebPreviewDocument } from './webPreview';

describe('Playground HTML, CSS, and JavaScript web preview builder', () => {
  it('inlines referenced CSS and JavaScript files and appends unreferenced workspace assets', () => {
    const preview = buildWebPreviewDocument({
      files: [
        {
          path: 'index.html',
          isFolder: false,
          content:
            '<!doctype html><html><head><link rel="stylesheet" href="styles.css"></head><body><h1>Hi</h1><script src="app.js"></script></body></html>',
        },
        {
          path: 'styles.css',
          isFolder: false,
          content: 'h1 { color: #635BDB; }',
        },
        {
          path: 'app.js',
          isFolder: false,
          content: 'console.log("hello preview");</script>',
        },
        {
          path: 'extra.js',
          isFolder: false,
          content: 'console.log("extra");',
        },
      ],
      activeFilePath: 'index.html',
      activeLanguageId: 'html',
      previewId: 'pv-1',
    });

    expect(preview.mode).toBe('html');
    expect(preview.html).toContain("connect-src 'none'");
    expect(preview.html).toContain('h1 { color: #635BDB; }');
    expect(preview.html).toContain('console.log("hello preview");<\\/script>');
    expect(preview.html).toContain('console.log("extra");');
    expect(preview.referencedFiles).toEqual(
      expect.arrayContaining(['index.html', 'styles.css', 'app.js', 'extra.js'])
    );
  });

  it('builds a styled CSS + JS preview when no HTML file exists and escapes Markdown safely', () => {
    const cssPreview = buildWebPreviewDocument({
      files: [
        { path: 'styles.css', isFolder: false, content: 'body { background: #fff; }' },
        { path: 'main.js', isFolder: false, content: 'console.log(123);' },
      ],
      activeLanguageId: 'css',
    });
    expect(cssPreview.mode).toBe('css');
    expect(cssPreview.html).toContain('body { background: #fff; }');
    expect(cssPreview.html).toContain('console.log(123);');

    const mdPreview = buildWebPreviewDocument({
      files: [{ path: 'README.md', isFolder: false, content: '# Title <script>alert(1)</script>' }],
      activeLanguageId: 'markdown',
    });
    expect(mdPreview.mode).toBe('markdown');
    expect(mdPreview.html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
  });
});
