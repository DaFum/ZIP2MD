/* ============================================
   ZIP2MD — ZIP Handler
   Extracts, analyzes and filters ZIP contents
   ============================================ */

const ZipHandler = {
  zip: null,
  archiveName: '',
  files: [],
  fileMap: new Map(),

  /**
   * Load and parse a ZIP file from File object or ArrayBuffer
   */
  async load(fileOrBuffer, fileName = 'archive.zip') {
    this.reset();
    this.archiveName = fileName;

    let buffer;
    if (fileOrBuffer instanceof File) {
      buffer = await fileOrBuffer.arrayBuffer();
    } else {
      buffer = fileOrBuffer;
    }

    this.zip = await JSZip.loadAsync(buffer);

    const entries = Object.values(this.zip.files).filter(f => !f.dir);
    this.files = [];
    this.fileMap.clear();

    for (const entry of entries) {
      const fileInfo = await this.analyzeEntry(entry);
      this.files.push(fileInfo);
      this.fileMap.set(fileInfo.path, fileInfo);
    }

    // Sort: directories first (natural), then files alphabetically
    this.files.sort((a, b) => a.path.localeCompare(b.path));

    return {
      archiveName: this.archiveName,
      totalFiles: this.files.length,
      files: this.files,
    };
  },

  /**
   * Analyze a single ZIP entry: size, binary detection, ignore status
   */
  async analyzeEntry(entry) {
    const path = entry.name;
    const fileName = path.split('/').pop();
    const size = entry._data?.uncompressedSize ?? 0;
    const ext = Utils.getExtension(fileName);

    let isBinary = Utils.isBinaryByExtension(fileName);
    let content = null;

    // Read content for text files (up to a reasonable limit for analysis)
    if (!isBinary && size > 0 && size <= 10 * 1024 * 1024) {
      try {
        const uint8 = await entry.async('uint8array');
        // Null-byte check for binary detection
        if (Utils.hasNullBytes(uint8.buffer)) {
          isBinary = true;
        } else {
          content = new TextDecoder('utf-8', { fatal: false }).decode(uint8);
        }
      } catch {
        isBinary = true;
      }
    } else if (!isBinary && size > 10 * 1024 * 1024) {
      // Too large to safely read for analysis — try anyway with truncated read
      try {
        const uint8 = await entry.async('uint8array');
        if (Utils.hasNullBytes(uint8.buffer)) {
          isBinary = true;
        } else {
          content = new TextDecoder('utf-8', { fatal: false }).decode(uint8);
        }
      } catch {
        isBinary = true;
      }
    }

    return {
      path,
      name: fileName,
      dir: path.includes('/'),
      size,
      ext,
      isBinary,
      content,
      selected: !isBinary, // Binary files deselected by default
      ignored: false,      // Set by filter logic
      language: Utils.detectLanguage(fileName),
    };
  },

  /**
   * Apply smart-ignore patterns and filters to all files
   */
  applyFilters({ ignorePatterns, maxSizeKB, nameFilter }) {
    const maxSizeBytes = maxSizeKB * 1024;
    const filterLower = nameFilter.toLowerCase().trim();

    for (const file of this.files) {
      // Smart ignore patterns
      file.ignored = Utils.matchesIgnorePattern(file.path, ignorePatterns);

      // Size filter
      if (file.size > maxSizeBytes) {
        file.ignored = true;
      }

      // Name filter (if provided, only matching files remain candidates)
      if (filterLower && !file.path.toLowerCase().includes(filterLower)) {
        file.ignored = true;
      }

      // Binary files are always effectively ignored unless manually selected
      if (file.isBinary && !file.selected) {
        // Keep ignored state separate from selection
      }
    }

    // Re-apply default selection: text files that aren't ignored
    for (const file of this.files) {
      if (!file.isBinary && !file.ignored) {
        // Only auto-select if user hasn't manually changed it
        // We track this via a separate mechanism in the app
      }
    }
  },

  /**
   * Get effective ignore patterns (defaults + user additions would go here)
   */
  getIgnorePatterns() {
    return [...Utils.DEFAULT_IGNORE_PATTERNS];
  },

  /**
   * Get selected files (selected && not ignored && not binary-excluded)
   */
  getSelectedFiles() {
    return this.files.filter(f => f.selected && !f.ignored && !f.isBinary);
  },

  /**
   * Get all text files (non-binary) for "select all text" action
   */
  getTextFiles() {
    return this.files.filter(f => !f.isBinary && !f.ignored);
  },

  /**
   * Build a nested tree structure for UI rendering
   */
  buildTree() {
    const root = { name: '', path: '', type: 'directory', children: new Map() };

    for (const file of this.files) {
      const parts = file.path.split('/');
      let node = root;
      let currentPath = '';

      for (let i = 0; i < parts.length; i++) {
        const part = parts[i];
        currentPath = currentPath ? `${currentPath}/${part}` : part;
        const isLast = i === parts.length - 1;

        if (!node.children.has(part)) {
          node.children.set(part, {
            name: part,
            path: currentPath,
            type: isLast ? 'file' : 'directory',
            file: isLast ? file : null,
            children: new Map(),
            expanded: false,
          });
        }
        node = node.children.get(part);
      }
    }

    return root;
  },

  /**
   * Set selection state for a file path
   */
  setSelected(path, selected) {
    const file = this.fileMap.get(path);
    if (file) {
      file.selected = selected;
      // Also update all files under a directory path
      if (path.endsWith('/')) {
        for (const f of this.files) {
          if (f.path.startsWith(path)) {
            f.selected = selected;
          }
        }
      }
    }
  },

  /**
   * Set selection for all files under a directory prefix
   */
  setSelectedPrefix(prefix, selected) {
    for (const f of this.files) {
      if (f.path === prefix || f.path.startsWith(prefix + '/')) {
        f.selected = selected;
      }
    }
  },

  /**
   * Select all non-binary, non-ignored files
   */
  selectAllText() {
    for (const f of this.files) {
      f.selected = !f.isBinary && !f.ignored;
    }
  },

  /**
   * Select/deselect all files
   */
  selectAll(selected) {
    for (const f of this.files) {
      f.selected = selected && !f.isBinary && !f.ignored;
    }
  },

  /**
   * Reset handler state
   */
  reset() {
    this.zip = null;
    this.archiveName = '';
    this.files = [];
    this.fileMap.clear();
  },

  /**
   * Get archive statistics
   */
  getStats() {
    const selected = this.getSelectedFiles();
    const totalSize = selected.reduce((sum, f) => sum + f.size, 0);
    const totalLines = selected.reduce((sum, f) => {
      if (!f.content) return sum;
      return sum + f.content.split('\n').length;
    }, 0);
    const totalChars = selected.reduce((sum, f) => sum + (f.content?.length || 0), 0);

    return {
      fileCount: selected.length,
      totalSize,
      totalLines,
      totalChars,
      estimatedTokens: Math.ceil(totalChars / 4),
    };
  },

  /**
   * Generate example/demo ZIP content
   */
  async generateExampleZip() {
    const zip = new JSZip();

    // README.md with embedded code fences (to test fence safety)
    zip.file('README.md', `# Demo Project

This is a sample project generated by ZIP2MD.

## Features

- Client-side ZIP processing
- Markdown generation
- Binary file detection

\`\`\`javascript
// Example inline code block within markdown
const example = true;
\`\`\`

## Installation

\`\`\`bash
npm install demo-project
\`\`\`
`);

    // Source files
    zip.file('src/index.ts', `import { helper } from './utils/parser';

const config = {
  name: 'demo',
  version: '1.0.0',
};

console.log('Hello from ZIP2MD!', config);

export { helper };
`);

    zip.file('src/utils/parser.ts', `/**
 * Parse a JSON string safely
 */
export function parse(json: string): Record<string, unknown> | null {
  try {
    return JSON.parse(json);
  } catch {
    return null;
  }
}

export const helper = (x: number) => x * 2;
`);

    zip.file('src/styles/main.css', `:root {
  --primary: #10B981;
  --background: #0B0D10;
}

body {
  margin: 0;
  font-family: 'Inter', sans-serif;
  background: var(--background);
}
`);

    // Config files
    zip.file('package.json', `{
  "name": "demo-project",
  "version": "1.0.0",
  "description": "A demo project for ZIP2MD",
  "main": "src/index.ts",
  "scripts": {
    "build": "tsc",
    "test": "jest"
  },
  "keywords": ["demo", "zip2md"],
  "license": "MIT"
}
`);

    zip.file('tsconfig.json', `{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "strict": true,
    "outDir": "dist"
  },
  "include": ["src"]
}
`);

    // Files that should be ignored by default
    zip.file('node_modules/some-package/index.js', `// This should be ignored by default
module.exports = {};
`);

    zip.file('.git/config', `[core]
	repositoryformatversion = 0
`);

    zip.file('package-lock.json', `{
  "name": "demo-project",
  "lockfileVersion": 3
}
`);

    // A binary file (fake PNG header)
    const pngHeader = new Uint8Array([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0x00, 0x00, 0x00, 0x0D]);
    zip.file('assets/logo.png', pngHeader);

    // A larger file to demonstrate size filtering
    zip.file('docs/large-file.txt', 'X'.repeat(600 * 1024)); // 600 KB

    // Generate the ZIP
    const buffer = await zip.generateAsync({ type: 'arraybuffer' });
    return buffer;
  },
};
