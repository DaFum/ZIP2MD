/* ============================================
   ZIP2MD — Markdown Generator
   Generates structured Markdown from selected files
   ============================================ */

const MarkdownGenerator = {
  /**
   * Generate the complete markdown document
   */
  generate(files, options = {}) {
    const {
      archiveName = 'archive',
      includeHeader = true,
      includeTree = true,
      showFileSizes = true,
      trimEmptyLines = true,
    } = options;

    const parts = [];

    // Document header
    if (includeHeader) {
      parts.push(this.generateHeader(archiveName, files));
    }

    // ASCII directory tree
    if (includeTree && files.length > 0) {
      parts.push(this.generateTreeSection(files));
    }

    // File sections
    for (const file of files) {
      if (!file.content && !file.isBinary) continue;
      parts.push(this.generateFileSection(file, showFileSizes, trimEmptyLines));
    }

    return parts.filter(Boolean).join('\n\n');
  },

  /**
   * Generate document header with archive info
   */
  generateHeader(archiveName, files) {
    const totalSize = files.reduce((sum, f) => sum + f.size, 0);
    const timestamp = new Date().toISOString().replace('T', ' ').substring(0, 19);

    return [
      `# ${this.escapeHeader(Utils.getBasename(archiveName))}`,
      '',
      `> Generiert mit ZIP2MD am ${timestamp}`,
      '',
      `| Metrik | Wert |`,
      `|--------|------|`,
      `| 📁 Archiv | \`${this.escapeInline(archiveName)}\` |`,
      `| 📄 Dateien | ${files.length} |`,
      `| 💾 Gesamtgröße | ${Utils.formatBytes(totalSize)} |`,
    ].join('\n');
  },

  /**
   * Generate ASCII tree section
   */
  generateTreeSection(files) {
    const tree = Utils.generateAsciiTree(files);
    if (!tree) return '';

    return [
      '## 📂 Verzeichnisstruktur',
      '',
      '```',
      tree,
      '```',
    ].join('\n');
  },

  /**
   * Generate a single file section
   */
  generateFileSection(file, showSize, trimEmptyLines) {
    let content = file.content || '';

    // Trim excess empty lines if enabled
    if (trimEmptyLines) {
      content = content
        .replace(/\n{3,}/g, '\n\n')  // Max 2 consecutive newlines
        .replace(/^\n+/, '')          // Leading newlines
        .replace(/\n+$/, '');         // Trailing newlines
    }

    const heading = showSize
      ? `## \`${this.escapeHeading(file.path)}\` <span class="file-size">${Utils.formatBytes(file.size)}</span>`
      : `## \`${this.escapeHeading(file.path)}\``;

    const language = file.language || 'text';
    const fence = this.getSafeFence(content);

    return [
      heading,
      '',
      `${fence}${language}`,
      content,
      fence,
    ].join('\n');
  },

  /**
   * Determine a safe code fence: always longer than any backtick run in the
   * content, so embedded fences (``` or longer) can never close the block early.
   */
  getSafeFence(content) {
    const runs = content.match(/`+/g) || [];
    let maxRun = 0;
    for (const run of runs) {
      if (run.length > maxRun) maxRun = run.length;
    }
    return '`'.repeat(Math.max(3, maxRun + 1));
  },

  /**
   * Escape special characters in headers
   */
  escapeHeader(text) {
    return text.replace(/[#*`\[\]]/g, '\\$&');
  },

  escapeHeading(text) {
    return text.replace(/`/g, '\\`');
  },

  escapeInline(text) {
    return text.replace(/`/g, '\\`');
  },

  /**
   * Generate markdown for a directory listing only (no content)
   */
  generateFileList(files) {
    const lines = files.map(f => `- \`${f.path}\` (${Utils.formatBytes(f.size)})`);
    return ['## 📄 Dateien', '', ...lines].join('\n');
  },
};
