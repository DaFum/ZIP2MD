/* ============================================
   ZIP2MD — Utility Functions
   ============================================ */

const Utils = {
  /**
   * Format bytes to human-readable string
   */
  formatBytes(bytes) {
    if (bytes === 0) return '0 B';
    const units = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(1024));
    return `${(bytes / Math.pow(1024, i)).toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
  },

  /**
   * Format number with thousands separator (de-DE)
   */
  formatNumber(num) {
    return num.toLocaleString('de-DE');
  },

  /**
   * Escape HTML special characters
   */
  escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  },

  /**
   * Debounce function
   */
  debounce(fn, delay) {
    let timer;
    return (...args) => {
      clearTimeout(timer);
      timer = setTimeout(() => fn(...args), delay);
    };
  },

  /**
   * Get file extension (lowercase, without dot)
   */
  getExtension(filename) {
    const parts = filename.split('.');
    return parts.length > 1 ? parts.pop().toLowerCase() : '';
  },

  /**
   * Get base filename without extension
   */
  getBasename(filename) {
    const parts = filename.split('.');
    return parts.length > 1 ? parts.slice(0, -1).join('.') : filename;
  },

  /**
   * Detect language identifier from file extension
   */
  detectLanguage(filename) {
    const ext = this.getExtension(filename);
    const map = {
      // JavaScript / TypeScript
      'js': 'javascript', 'mjs': 'javascript', 'cjs': 'javascript', 'jsx': 'jsx',
      'ts': 'typescript', 'mts': 'typescript', 'cts': 'typescript', 'tsx': 'tsx',
      // Web
      'html': 'html', 'htm': 'html', 'css': 'css', 'scss': 'scss', 'sass': 'sass', 'less': 'less',
      // Data
      'json': 'json', 'jsonc': 'jsonc', 'json5': 'json5', 'yaml': 'yaml', 'yml': 'yaml',
      'toml': 'toml', 'xml': 'xml', 'csv': 'csv', 'tsv': 'tsv', 'ini': 'ini', 'env': 'bash',
      // Programming languages
      'py': 'python', 'pyw': 'python',
      'rb': 'ruby',
      'php': 'php',
      'java': 'java',
      'kt': 'kotlin', 'kts': 'kotlin',
      'swift': 'swift',
      'go': 'go',
      'rs': 'rust',
      'c': 'c', 'h': 'c',
      'cpp': 'cpp', 'cc': 'cpp', 'cxx': 'cpp', 'hpp': 'cpp',
      'cs': 'csharp',
      'scala': 'scala',
      'lua': 'lua',
      'r': 'r',
      'sql': 'sql',
      'sh': 'bash', 'bash': 'bash', 'zsh': 'bash', 'fish': 'bash',
      'ps1': 'powershell', 'psm1': 'powershell',
      'vim': 'vim',
      'el': 'elisp',
      'ex': 'elixir', 'exs': 'elixir',
      'erl': 'erlang', 'hrl': 'erlang',
      'hs': 'haskell', 'lhs': 'haskell',
      'ml': 'ocaml', 'mli': 'ocaml',
      'clj': 'clojure', 'cljs': 'clojure', 'cljc': 'clojure', 'edn': 'clojure',
      'fs': 'fsharp', 'fsx': 'fsharp', 'fsi': 'fsharp',
      'dart': 'dart',
      'groovy': 'groovy', 'gradle': 'groovy',
      'tf': 'hcl', 'tfvars': 'hcl',
      'dockerfile': 'dockerfile',
      // Markup / Documentation
      'md': 'markdown', 'markdown': 'markdown', 'mdx': 'markdown',
      'rst': 'restructuredtext',
      'adoc': 'asciidoc',
      'tex': 'latex',
      // Config
      'lock': 'json',
      'gitignore': 'gitignore', 'gitattributes': 'gitignore', 'dockerignore': 'gitignore',
      'editorconfig': 'ini',
      // Shell scripts
      'command': 'bash',
      // Other
      'txt': 'text', 'text': 'text', 'log': 'text',
      'svg': 'xml',
      'vue': 'vue', 'svelte': 'svelte',
    };
    return map[ext] || ext || 'text';
  },

  /**
   * Known binary file extensions
   */
  BINARY_EXTENSIONS: new Set([
    // Images
    'png', 'jpg', 'jpeg', 'gif', 'bmp', 'webp', 'ico', 'tiff', 'tif', 'avif', 'heic', 'heif',
    // Documents
    'pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'odt', 'ods', 'odp',
    // Archives
    'zip', 'tar', 'gz', 'tgz', 'bz2', 'xz', '7z', 'rar', 'jar', 'war', 'ear',
    // Fonts
    'woff', 'woff2', 'ttf', 'otf', 'eot',
    // Executables / Libraries
    'exe', 'dll', 'so', 'dylib', 'bin', 'obj', 'o', 'a', 'lib', 'class',
    'apk', 'ipa', 'deb', 'rpm', 'msi', 'dmg', 'iso',
    // Media
    'mp3', 'mp4', 'avi', 'mkv', 'mov', 'wmv', 'flv', 'webm', 'm4a', 'wav', 'ogg', 'flac',
    'wma', 'aac', 'm4v', '3gp',
    // Data / Database
    'db', 'sqlite', 'sqlite3', 'parquet', 'arrow', 'fee', 'feather',
    // Other binaries
    'pyc', 'pyo', 'wasm', 'dat', 'dat', 'lockb', 'swp', 'swo',
    'DS_Store'.toLowerCase(),
  ]),

  /**
   * Check if a filename is likely binary based on extension
   */
  isBinaryByExtension(filename) {
    const ext = this.getExtension(filename);
    const basename = filename.split('/').pop().toLowerCase();
    if (this.BINARY_EXTENSIONS.has(ext) || this.BINARY_EXTENSIONS.has(basename)) {
      return true;
    }
    return false;
  },

  /**
   * Check buffer for null bytes (binary content detection)
   */
  hasNullBytes(buffer, sampleSize = 8000) {
    const view = new Uint8Array(buffer, 0, Math.min(sampleSize, buffer.byteLength));
    for (let i = 0; i < view.length; i++) {
      if (view[i] === 0) return true;
    }
    return false;
  },

  /**
   * Default smart-ignore patterns
   */
  DEFAULT_IGNORE_PATTERNS: [
    'node_modules/',
    '.git/',
    '.svn/',
    '.hg/',
    'dist/',
    'build/',
    'out/',
    'coverage/',
    '.next/',
    '.nuxt/',
    '.cache/',
    '.parcel-cache/',
    'target/',
    'vendor/bundle/',
    '__pycache__/',
    '.pytest_cache/',
    '.mypy_cache/',
    '.venv/',
    'venv/',
    'env/',
    '.env/',
    'bin/',
    'obj/',
    '.DS_Store',
    'Thumbs.db',
    'desktop.ini',
    'package-lock.json',
    'yarn.lock',
    'pnpm-lock.yaml',
    'bun.lockb',
    'composer.lock',
    'Gemfile.lock',
    'Cargo.lock',
    'poetry.lock',
    'Pipfile.lock',
    '*.pyc',
    '*.pyo',
    '*.class',
    '*.min.js',
    '*.min.css',
    '*.map',
  ],

  /**
   * Check if path matches ignore patterns
   */
  matchesIgnorePattern(path, patterns) {
    const fileName = path.split('/').pop();
    const lowerPath = path.toLowerCase();
    return patterns.some(pattern => {
      const p = pattern.toLowerCase();
      // Directory pattern (ends with /)
      if (p.endsWith('/')) {
        return lowerPath.includes(p) || lowerPath.startsWith(p);
      }
      // Wildcard pattern (*.ext)
      if (p.startsWith('*.')) {
        const ext = p.slice(2);
        return fileName.toLowerCase().endsWith('.' + ext);
      }
      // Exact filename match
      if (!p.includes('/')) {
        return fileName.toLowerCase() === p;
      }
      // Partial path match
      return lowerPath.includes(p);
    });
  },

  /**
   * Generate ASCII directory tree of selected files
   */
  generateAsciiTree(files) {
    if (files.length === 0) return '';

    // Build tree structure
    const root = {};
    for (const file of files) {
      const parts = file.path.split('/');
      let node = root;
      for (let i = 0; i < parts.length; i++) {
        const part = parts[i];
        if (!node[part]) {
          node[part] = i === parts.length - 1 ? null : {};
        }
        if (node[part] === null) break;
        node = node[part];
      }
    }

    const lines = [];

    function walk(node, prefix = '') {
      const keys = Object.keys(node).sort((a, b) => {
        // Directories first, then files
        const aIsDir = node[a] !== null;
        const bIsDir = node[b] !== null;
        if (aIsDir !== bIsDir) return aIsDir ? -1 : 1;
        return a.localeCompare(b);
      });

      keys.forEach((key, index) => {
        const isLast = index === keys.length - 1;
        const connector = isLast ? '└── ' : '├── ';
        const isDir = node[key] !== null;
        lines.push(prefix + connector + (isDir ? key + '/' : key));
        if (isDir) {
          const nextPrefix = prefix + (isLast ? '    ' : '│   ');
          walk(node[key], nextPrefix);
        }
      });
    }

    walk(root);
    return lines.join('\n');
  },

  /**
   * Show toast notification
   */
  toast(message, type = 'success', duration = 3000) {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;

    const icon = type === 'success'
      ? '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="20 6 9 17 4 12"/></svg>'
      : '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>';

    toast.innerHTML = `
      <span class="toast-icon">${icon}</span>
      <span>${this.escapeHtml(message)}</span>
    `;

    container.appendChild(toast);

    setTimeout(() => {
      toast.classList.add('removing');
      setTimeout(() => toast.remove(), 200);
    }, duration);
  },

  /**
   * Copy text to clipboard
   */
  async copyToClipboard(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback for older browsers
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      const success = document.execCommand('copy');
      textarea.remove();
      return success;
    }
  },

  /**
   * Download text as file
   */
  downloadFile(content, filename, mimeType = 'text/markdown') {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  },
};

// Export for use in other scripts
if (typeof module !== 'undefined' && module.exports) {
  module.exports = Utils;
}
