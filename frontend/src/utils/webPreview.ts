export interface PreviewWorkspaceFile {
  path: string;
  isFolder: boolean;
  content: string;
}

export interface BuiltWebPreview {
  html: string | null;
  mode: 'html' | 'css' | 'markdown' | 'none';
  referencedFiles: string[];
}

function normalizeLookupPath(path: string): string {
  return path.replace(/\\/g, '/').replace(/^\.\//, '').replace(/^\/+/, '').trim().toLowerCase();
}

function escapeInlineScript(code: string): string {
  return code.replace(/<\/script/gi, '<\\/script');
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildConsoleBridgeScript(previewId: string): string {
  const safeId = JSON.stringify(previewId);
  return `<script>
(function () {
  var PREVIEW_ID = ${safeId};
  function send(level, parts) {
    try {
      var message = parts.map(function (item) {
        if (typeof item === 'string') return item;
        try { return JSON.stringify(item); } catch (e) { return String(item); }
      }).join(' ');
      window.parent.postMessage({
        source: 'codeflow-web-preview',
        previewId: PREVIEW_ID,
        level: level,
        message: message
      }, '*');
    } catch (e) {}
  }
  ['log', 'info', 'warn', 'error'].forEach(function (level) {
    var orig = console[level];
    console[level] = function () {
      var args = Array.prototype.slice.call(arguments);
      send(level, args);
      if (typeof orig === 'function') orig.apply(console, args);
    };
  });
  window.addEventListener('error', function (ev) {
    send('error', [ev && ev.message ? ev.message : 'Preview script error']);
  });
  window.addEventListener('unhandledrejection', function (ev) {
    var reason = ev && ev.reason ? (ev.reason.message || ev.reason) : 'Unhandled promise rejection';
    send('error', [reason]);
  });
})();
</script>`;
}

const PREVIEW_CSP_META =
  '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; script-src \'unsafe-inline\'; img-src data: blob:; font-src data:; connect-src \'none\';" />';

function injectIntoHead(html: string, tags: string): string {
  if (!tags) return html;
  if (/<head[^>]*>/i.test(html)) {
    return html.replace(/<head[^>]*>/i, (match) => `${match}\n${tags}`);
  }
  if (/<html[^>]*>/i.test(html)) {
    return html.replace(/<html[^>]*>/i, (match) => `${match}\n<head>\n${tags}\n</head>`);
  }
  return `<!doctype html><html><head>${tags}</head><body>${html}</body></html>`;
}

function injectBeforeBodyEnd(html: string, tags: string): string {
  if (!tags) return html;
  if (/<\/body>/i.test(html)) {
    return html.replace(/<\/body>/i, `${tags}\n</body>`);
  }
  return `${html}\n${tags}`;
}

export function buildWebPreviewDocument(params: {
  files: PreviewWorkspaceFile[];
  activeFilePath?: string | null;
  activeLanguageId?: string;
  previewId?: string;
}): BuiltWebPreview {
  const nonFolders = params.files.filter((f) => !f.isFolder);
  const byNormalizedPath = new Map<string, PreviewWorkspaceFile>();
  for (const file of nonFolders) {
    byNormalizedPath.set(normalizeLookupPath(file.path), file);
  }

  const activeNorm = params.activeFilePath ? normalizeLookupPath(params.activeFilePath) : null;
  const htmlFiles = nonFolders.filter((f) => /\.html?$/i.test(f.path));
  const cssFiles = nonFolders.filter((f) => /\.css$/i.test(f.path));
  const jsFiles = nonFolders.filter((f) => /\.(js|mjs|cjs)$/i.test(f.path));
  const mdFiles = nonFolders.filter((f) => /\.md$/i.test(f.path));

  const previewId = params.previewId || 'default-preview';
  const bridgeTag = buildConsoleBridgeScript(previewId);

  if (
    (params.activeLanguageId === 'markdown' || (activeNorm && activeNorm.endsWith('.md'))) &&
    mdFiles.length > 0 &&
    htmlFiles.length === 0
  ) {
    const mdFile =
      (activeNorm ? byNormalizedPath.get(activeNorm) : undefined) ?? mdFiles[0];
    return {
      html: `<!doctype html><html><head>${PREVIEW_CSP_META}</head><body style="font-family:Inter,sans-serif;padding:16px;color:#172033;white-space:pre-wrap;line-height:1.6;">${escapeHtml(
        mdFile.content
      )}</body></html>`,
      mode: 'markdown',
      referencedFiles: [mdFile.path],
    };
  }

  if (htmlFiles.length > 0) {
    const htmlFile =
      (activeNorm && /\.html?$/i.test(activeNorm) ? byNormalizedPath.get(activeNorm) : undefined) ??
      htmlFiles.find((f) => normalizeLookupPath(f.path) === 'index.html') ??
      htmlFiles[0];

    const consumed = new Set<string>([normalizeLookupPath(htmlFile.path)]);
    let doc = htmlFile.content;

    // Inline <link rel="stylesheet" href="..."> matching workspace CSS files
    doc = doc.replace(
      /<link\b[^>]*href=["']([^"']+)["'][^>]*>/gi,
      (fullTag, href: string) => {
        if (!/rel=["']?stylesheet["']?/i.test(fullTag) && !href.toLowerCase().endsWith('.css')) {
          return fullTag;
        }
        const matched = byNormalizedPath.get(normalizeLookupPath(href));
        if (!matched) return fullTag;
        consumed.add(normalizeLookupPath(matched.path));
        return `<style data-codeflow-file="${escapeHtml(matched.path)}">\n${matched.content}\n</style>`;
      }
    );

    // Inline <script src="..."></script> matching workspace JS files
    doc = doc.replace(
      /<script\b([^>]*)\bsrc=["']([^"']+)["']([^>]*)>\s*<\/script>/gi,
      (fullTag, _before: string, src: string) => {
        const matched = byNormalizedPath.get(normalizeLookupPath(src));
        if (!matched) return fullTag;
        consumed.add(normalizeLookupPath(matched.path));
        return `<script data-codeflow-file="${escapeHtml(matched.path)}">\n${escapeInlineScript(
          matched.content
        )}\n</script>`;
      }
    );

    const extraCss = cssFiles
      .filter((f) => !consumed.has(normalizeLookupPath(f.path)))
      .map((f) => {
        consumed.add(normalizeLookupPath(f.path));
        return `<style data-codeflow-file="${escapeHtml(f.path)}">\n${f.content}\n</style>`;
      })
      .join('\n');

    const extraJs = jsFiles
      .filter((f) => !consumed.has(normalizeLookupPath(f.path)))
      .map((f) => {
        consumed.add(normalizeLookupPath(f.path));
        return `<script data-codeflow-file="${escapeHtml(f.path)}">\n${escapeInlineScript(
          f.content
        )}\n</script>`;
      })
      .join('\n');

    doc = injectIntoHead(doc, `${PREVIEW_CSP_META}\n${bridgeTag}${extraCss ? `\n${extraCss}` : ''}`);
    doc = injectBeforeBodyEnd(doc, extraJs);

    return {
      html: doc,
      mode: 'html',
      referencedFiles: Array.from(consumed),
    };
  }

  if (cssFiles.length > 0) {
    const cssTags = cssFiles
      .map((c) => `<style data-codeflow-file="${escapeHtml(c.path)}">\n${c.content}\n</style>`)
      .join('\n');
    const jsTags = jsFiles
      .map(
        (j) =>
          `<script data-codeflow-file="${escapeHtml(j.path)}">\n${escapeInlineScript(
            j.content
          )}\n</script>`
      )
      .join('\n');

    return {
      html: `<!doctype html><html><head>${PREVIEW_CSP_META}\n${bridgeTag}\n${cssTags}</head><body style="font-family:Inter,sans-serif;padding:16px;"><h3>CSS Preview</h3><p>Add an <code>index.html</code> file in this workspace to customize the full markup alongside your CSS and JavaScript.</p>${jsTags}</body></html>`,
      mode: 'css',
      referencedFiles: [...cssFiles.map((f) => f.path), ...jsFiles.map((f) => f.path)],
    };
  }

  if (mdFiles.length > 0) {
    return {
      html: `<!doctype html><html><head>${PREVIEW_CSP_META}</head><body style="font-family:Inter,sans-serif;padding:16px;color:#172033;white-space:pre-wrap;line-height:1.6;">${escapeHtml(
        mdFiles[0].content
      )}</body></html>`,
      mode: 'markdown',
      referencedFiles: [mdFiles[0].path],
    };
  }

  return {
    html: null,
    mode: 'none',
    referencedFiles: [],
  };
}
