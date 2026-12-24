/* ============================================
   ZIP2MD — Main Application
   ============================================ */

// Sanitizing rules for the rendered preview:
// DOMPurify removes scripts/active content by default; the blocklist additionally
// prevents network loads (images, iframes, styles, src attributes) so that
// archive-controlled content can never become active or remote page content.
const PREVIEW_PURIFY_CONFIG = {
  FORBID_TAGS: [
    'img', 'iframe', 'frame', 'frameset', 'object', 'embed', 'link', 'meta',
    'style', 'form', 'input', 'button', 'textarea', 'select', 'option',
    'audio', 'video', 'source', 'track', 'svg', 'math',
  ],
  FORBID_ATTR: ['src', 'srcset', 'style', 'background', 'poster'],
};

const App = {
  currentView: 'raw',
  currentMarkdown: '',
  isMobileFilesTab: true,

  // Filter state
  filters: {
    ignorePatterns: [...Utils.DEFAULT_IGNORE_PATTERNS],
    maxSizeKB: 500,
    nameFilter: '',
  },

  // Markdown options
  options: {
    includeHeader: true,
    includeTree: true,
    showFileSizes: true,
    trimEmptyLines: true,
  },

  init() {
    this.cacheDom();
    this.bindEvents();
    FileTree.init('file-tree', () => this.onSelectionChange());
    this.setMobileTab('files');
  },

  cacheDom() {
    this.dom = {
      // Dropzone
      dropzone: document.getElementById('dropzone'),
      fileInput: document.getElementById('file-input'),
      btnBrowse: document.getElementById('btn-browse'),

      // File browser
      fileBrowser: document.getElementById('file-browser'),
      archiveName: document.getElementById('archive-name'),
      archiveMeta: document.getElementById('archive-meta'),
      btnReset: document.getElementById('btn-reset'),

      // Filters
      filterInput: document.getElementById('filter-input'),
      maxSizeInput: document.getElementById('max-size-input'),
      btnSelectAll: document.getElementById('btn-select-all'),
      btnSelectNone: document.getElementById('btn-select-none'),
      btnSelectText: document.getElementById('btn-select-text'),

      // Toolbar
      viewToggle: document.getElementById('view-toggle'),
      optTree: document.getElementById('opt-tree'),
      optSizes: document.getElementById('opt-sizes'),
      optTrim: document.getElementById('opt-trim'),

      // Telemetry
      statFiles: document.getElementById('stat-files'),
      statSize: document.getElementById('stat-size'),
      statLines: document.getElementById('stat-lines'),
      statTokens: document.getElementById('stat-tokens'),

      // Output
      emptyOutput: document.getElementById('empty-output'),
      markdownRaw: document.getElementById('markdown-raw'),
      markdownRawCode: document.getElementById('markdown-raw-code'),
      markdownPreview: document.getElementById('markdown-preview'),

      // Actions
      btnCopy: document.getElementById('btn-copy'),
      btnDownload: document.getElementById('btn-download'),

      // Header
      btnExample: document.getElementById('btn-example'),

      // Loading
      loadingOverlay: document.getElementById('loading-overlay'),
      loadingText: document.getElementById('loading-text'),
      loadingBarFill: document.getElementById('loading-bar-fill'),

      // Mobile tabs
      mobileTabs: document.getElementById('mobile-tabs'),
      sidebarFiles: document.getElementById('sidebar-files'),
      sidebarMarkdown: document.getElementById('sidebar-markdown'),
    };
  },

  bindEvents() {
    const d = this.dom;

    // Dropzone events
    d.btnBrowse.addEventListener('click', (e) => {
      e.stopPropagation();
      d.fileInput.click();
    });

    d.dropzone.addEventListener('click', () => d.fileInput.click());
    d.fileInput.addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (file) this.handleFile(file);
    });

    // Drag & Drop
    ['dragenter', 'dragover'].forEach(eventName => {
      d.dropzone.addEventListener(eventName, (e) => {
        e.preventDefault();
        e.stopPropagation();
        d.dropzone.classList.add('dragover');
      });
    });

    ['dragleave', 'drop'].forEach(eventName => {
      d.dropzone.addEventListener(eventName, (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (eventName === 'dragleave' && e.target !== d.dropzone) return;
        d.dropzone.classList.remove('dragover');
      });
    });

    d.dropzone.addEventListener('drop', (e) => {
      const file = e.dataTransfer.files[0];
      if (file && file.name.endsWith('.zip')) {
        this.handleFile(file);
      } else if (file) {
        Utils.toast('Bitte eine .zip Datei ablegen', 'error');
      }
    });

    // Prevent default drop behavior on the whole window
    window.addEventListener('dragover', (e) => e.preventDefault());
    window.addEventListener('drop', (e) => e.preventDefault());

    // Reset
    d.btnReset.addEventListener('click', () => this.reset());

    // Example ZIP
    d.btnExample.addEventListener('click', () => this.loadExample());

    // Filters
    d.filterInput.addEventListener('input', Utils.debounce(() => {
      this.filters.nameFilter = d.filterInput.value;
      this.applyFilters();
    }, 200));

    d.maxSizeInput.addEventListener('change', () => {
      this.filters.maxSizeKB = Math.max(1, parseInt(d.maxSizeInput.value) || 500);
      d.maxSizeInput.value = this.filters.maxSizeKB;
      this.applyFilters();
    });

    // Selection buttons
    d.btnSelectAll.addEventListener('click', () => {
      ZipHandler.selectAll(true);
      FileTree.refresh();
      this.onSelectionChange();
    });

    d.btnSelectNone.addEventListener('click', () => {
      ZipHandler.selectAll(false);
      FileTree.refresh();
      this.onSelectionChange();
    });

    d.btnSelectText.addEventListener('click', () => {
      ZipHandler.selectAllText();
      FileTree.refresh();
      this.onSelectionChange();
    });

    // View toggle
    d.viewToggle.addEventListener('click', (e) => {
      const btn = e.target.closest('.view-btn');
      if (!btn) return;
      this.setView(btn.dataset.view);
    });

    // Option toggles
    d.optTree.addEventListener('change', () => {
      this.options.includeTree = d.optTree.checked;
      this.regenerate();
    });
    d.optSizes.addEventListener('change', () => {
      this.options.showFileSizes = d.optSizes.checked;
      this.regenerate();
    });
    d.optTrim.addEventListener('change', () => {
      this.options.trimEmptyLines = d.optTrim.checked;
      this.regenerate();
    });

    // Actions
    d.btnCopy.addEventListener('click', () => this.copyMarkdown());
    d.btnDownload.addEventListener('click', () => this.downloadMarkdown());

    // Mobile tabs
    d.mobileTabs.addEventListener('click', (e) => {
      const tab = e.target.closest('.mobile-tab');
      if (!tab) return;
      this.setMobileTab(tab.dataset.tab);
    });
  },

  /**
   * Handle uploaded ZIP file
   */
  async handleFile(file) {
    if (!file.name.toLowerCase().endsWith('.zip')) {
      Utils.toast('Ungültiges Format: Bitte eine .zip Datei wählen', 'error');
      return;
    }

    this.showLoading('ZIP wird entpackt…');

    try {
      await ZipHandler.load(file, file.name);
      this.onZipLoaded();
      Utils.toast(`ZIP geladen: ${ZipHandler.files.length} Dateien gefunden`, 'success');
    } catch (err) {
      console.error(err);
      if (err.message?.includes('password') || err.message?.includes('encrypted')) {
        Utils.toast('ZIP ist passwortgeschützt und kann nicht gelesen werden', 'error');
      } else if (err.message?.includes('corrupt') || err.message?.includes('End of data')) {
        Utils.toast('ZIP-Datei ist beschädigt oder ungültig', 'error');
      } else {
        Utils.toast('Fehler beim Lesen der ZIP-Datei', 'error');
      }
      this.reset();
    } finally {
      this.hideLoading();
    }
  },

  /**
   * Load the example ZIP
   */
  async loadExample() {
    this.showLoading('Beispiel-ZIP wird erstellt…');

    try {
      const buffer = await ZipHandler.generateExampleZip();
      await ZipHandler.load(buffer, 'beispiel-projekt.zip');
      this.onZipLoaded();
      Utils.toast('Beispiel-Projekt geladen — einfach ausprobieren!', 'success');
    } catch (err) {
      console.error(err);
      Utils.toast('Fehler beim Erstellen des Beispiel-ZIP', 'error');
    } finally {
      this.hideLoading();
    }
  },

  /**
   * Called after a ZIP has been successfully loaded
   */
  onZipLoaded() {
    const d = this.dom;

    // Update archive info
    d.archiveName.textContent = ZipHandler.archiveName;
    d.archiveMeta.textContent = `${ZipHandler.files.length} Dateien`;

    // Switch views
    d.dropzone.classList.add('hidden');
    d.fileBrowser.classList.remove('hidden');
    d.emptyOutput.classList.add('hidden');

    // Apply default filters
    this.applyFilters();

    // Initial selection: all text files
    ZipHandler.selectAllText();
    FileTree.render();

    // Generate initial markdown
    this.regenerate();

    // Enable actions
    d.btnCopy.disabled = false;
    d.btnDownload.disabled = false;
  },

  /**
   * Apply current filters to files
   */
  applyFilters() {
    ZipHandler.applyFilters({
      ignorePatterns: this.filters.ignorePatterns,
      maxSizeKB: this.filters.maxSizeKB,
      nameFilter: this.filters.nameFilter,
    });
    FileTree.refresh();
    this.onSelectionChange();
  },

  /**
   * Called when file selection changes
   */
  onSelectionChange() {
    this.regenerate();
  },

  /**
   * Regenerate markdown from current selection
   */
  regenerate() {
    const selected = ZipHandler.getSelectedFiles();

    if (selected.length === 0) {
      this.currentMarkdown = '';
      this.updateOutput();
      this.updateTelemetry();
      return;
    }

    this.currentMarkdown = MarkdownGenerator.generate(selected, {
      archiveName: ZipHandler.archiveName,
      includeHeader: this.options.includeHeader,
      includeTree: this.options.includeTree,
      showFileSizes: this.options.showFileSizes,
      trimEmptyLines: this.options.trimEmptyLines,
    });

    this.updateOutput();
    this.updateTelemetry();
  },

  /**
   * Update the output area (raw or rendered)
   */
  updateOutput() {
    const d = this.dom;

    if (!this.currentMarkdown) {
      d.emptyOutput.classList.remove('hidden');
      d.markdownRaw.classList.add('hidden');
      d.markdownPreview.classList.add('hidden');
      d.btnCopy.disabled = true;
      d.btnDownload.disabled = true;
      return;
    }

    d.emptyOutput.classList.add('hidden');
    d.btnCopy.disabled = false;
    d.btnDownload.disabled = false;

    if (this.currentView === 'raw') {
      d.markdownRawCode.textContent = this.currentMarkdown;
      d.markdownRaw.classList.remove('hidden');
      d.markdownPreview.classList.add('hidden');
    } else {
      this.renderPreview();
      d.markdownRaw.classList.add('hidden');
      d.markdownPreview.classList.remove('hidden');
    }
  },

  /**
   * Render the markdown preview as sanitized HTML.
   * Fail-safe: if the sanitizer is unavailable, show plain text instead.
   */
  renderPreview() {
    const d = this.dom;
    if (typeof DOMPurify === 'undefined') {
      d.markdownPreview.textContent = this.currentMarkdown;
      Utils.toast('Vorschau ohne Sanitizer — bitte Raw-Ansicht nutzen', 'error');
      return;
    }
    const html = marked.parse(this.currentMarkdown);
    d.markdownPreview.innerHTML = DOMPurify.sanitize(html, PREVIEW_PURIFY_CONFIG);
  },

  /**
   * Update telemetry statistics
   */
  updateTelemetry() {
    const stats = ZipHandler.getStats();
    const d = this.dom;

    d.statFiles.textContent = Utils.formatNumber(stats.fileCount);
    d.statSize.textContent = Utils.formatBytes(stats.totalSize);
    d.statLines.textContent = Utils.formatNumber(stats.totalLines);
    d.statTokens.textContent = Utils.formatNumber(stats.estimatedTokens);
  },

  /**
   * Switch between raw and rendered view
   */
  setView(view) {
    this.currentView = view;
    const d = this.dom;

    d.viewToggle.querySelectorAll('.view-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.view === view);
    });

    this.updateOutput();
  },

  /**
   * Copy markdown to clipboard
   */
  async copyMarkdown() {
    if (!this.currentMarkdown) return;

    const success = await Utils.copyToClipboard(this.currentMarkdown);
    if (success) {
      Utils.toast('Markdown in Zwischenablage kopiert!', 'success');
      this.showCopyFeedback();
    } else {
      Utils.toast('Kopieren fehlgeschlagen', 'error');
    }
  },

  /**
   * Show visual feedback on copy button
   */
  showCopyFeedback() {
    const btn = this.dom.btnCopy;
    const original = btn.innerHTML;
    btn.innerHTML = `
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <polyline points="20 6 9 17 4 12"/>
      </svg>
      Kopiert!
    `;
    btn.style.background = 'var(--accent)';
    btn.style.color = '#000';

    setTimeout(() => {
      btn.innerHTML = original;
      btn.style.background = '';
      btn.style.color = '';
    }, 2000);
  },

  /**
   * Download markdown as .md file
   */
  downloadMarkdown() {
    if (!this.currentMarkdown) return;

    const baseName = Utils.getBasename(ZipHandler.archiveName) || 'output';
    const filename = `${baseName}.md`;
    Utils.downloadFile(this.currentMarkdown, filename);
    Utils.toast(`Datei "${filename}" heruntergeladen`, 'success');
  },

  /**
   * Reset to empty state
   */
  reset() {
    ZipHandler.reset();
    const d = this.dom;

    d.dropzone.classList.remove('hidden');
    d.fileBrowser.classList.add('hidden');
    d.emptyOutput.classList.remove('hidden');
    d.markdownRaw.classList.add('hidden');
    d.markdownPreview.classList.add('hidden');
    d.fileInput.value = '';
    d.btnCopy.disabled = true;
    d.btnDownload.disabled = true;

    this.currentMarkdown = '';
    this.updateTelemetry();
  },

  /**
   * Switch mobile tab
   */
  setMobileTab(tab) {
    this.isMobileFilesTab = tab === 'files';
    const d = this.dom;

    d.mobileTabs.querySelectorAll('.mobile-tab').forEach(t => {
      t.classList.toggle('active', t.dataset.tab === tab);
    });

    if (window.innerWidth <= 768) {
      d.sidebarFiles.classList.toggle('hidden-mobile', tab !== 'files');
      d.sidebarMarkdown.classList.toggle('hidden-mobile', tab !== 'markdown');
    }
  },

  /**
   * Show loading overlay
   */
  showLoading(text = 'Verarbeite…') {
    this.dom.loadingText.textContent = text;
    this.dom.loadingBarFill.style.width = '30%';
    this.dom.loadingOverlay.classList.remove('hidden');

    // Indeterminate progress animation
    clearInterval(this._loadingInterval);
    let progress = 30;
    this._loadingInterval = setInterval(() => {
      progress = Math.min(progress + Math.random() * 15, 90);
      this.dom.loadingBarFill.style.width = `${progress}%`;
    }, 200);
  },

  /**
   * Hide loading overlay
   */
  hideLoading() {
    clearInterval(this._loadingInterval);
    this.dom.loadingBarFill.style.width = '100%';
    setTimeout(() => {
      this.dom.loadingOverlay.classList.add('hidden');
      this.dom.loadingBarFill.style.width = '0%';
    }, 200);
  },
};

// Initialize when DOM is ready
document.addEventListener('DOMContentLoaded', () => App.init());
