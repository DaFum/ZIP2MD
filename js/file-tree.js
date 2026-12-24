/* ============================================
   ZIP2MD — File Tree UI
   Renders interactive folder/file tree with checkboxes
   ============================================ */

const FileTree = {
  container: null,
  root: null,
  onSelectionChange: null,

  /**
   * Initialize the file tree in a container
   */
  init(containerId, onChange) {
    this.container = document.getElementById(containerId);
    this.onSelectionChange = onChange;
  },

  /**
   * Render the tree from ZipHandler data
   */
  render() {
    if (!this.container) return;

    this.root = ZipHandler.buildTree();
    this.container.innerHTML = '';

    const fragment = document.createDocumentFragment();
    for (const child of this.sortedChildren(this.root)) {
      fragment.appendChild(this.renderNode(child, 0));
    }
    this.container.appendChild(fragment);
  },

  /**
   * Sort children: directories first, then files, alphabetically
   */
  sortedChildren(node) {
    return Array.from(node.children.values()).sort((a, b) => {
      if (a.type !== b.type) {
        return a.type === 'directory' ? -1 : 1;
      }
      return a.name.localeCompare(b.name);
    });
  },

  /**
   * Render a single tree node (directory or file)
   */
  renderNode(node, depth) {
    const wrapper = document.createElement('div');
    wrapper.className = `tree-node ${node.type === 'directory' ? 'is-directory' : 'is-file'}`;
    if (node.expanded) wrapper.classList.add('expanded');

    // Row
    const row = document.createElement('div');
    row.className = 'tree-row';
    row.style.paddingLeft = `${depth * 4 + 6}px`;

    // Expand/collapse toggle (directories only)
    const toggle = document.createElement('span');
    if (node.type === 'directory') {
      toggle.className = 'tree-toggle';
      toggle.innerHTML = '<svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><polyline points="9 18 15 12 9 6"/></svg>';
      toggle.addEventListener('click', (e) => {
        e.stopPropagation();
        node.expanded = !node.expanded;
        wrapper.classList.toggle('expanded', node.expanded);
      });
    } else {
      toggle.className = 'tree-toggle placeholder';
    }
    row.appendChild(toggle);

    // Checkbox
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.className = 'tree-checkbox';
    checkbox.checked = node.type === 'file'
      ? node.file.selected && !node.file.ignored && !node.file.isBinary
      : this.isDirectorySelected(node);
    checkbox.indeterminate = node.type === 'directory' && this.isDirectoryIndeterminate(node);
    checkbox.disabled = node.type === 'file' && (node.file.isBinary || node.file.ignored);
    checkbox.addEventListener('change', () => this.handleCheckboxChange(node, checkbox.checked));
    row.appendChild(checkbox);

    // Icon
    const icon = document.createElement('span');
    icon.className = 'tree-icon';
    if (node.type === 'directory') {
      icon.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>';
    } else {
      icon.innerHTML = this.getFileIcon(node.file);
    }
    row.appendChild(icon);

    // Name
    const name = document.createElement('span');
    name.className = 'tree-name';
    name.textContent = node.name + (node.type === 'directory' ? '/' : '');
    name.title = node.path;
    row.appendChild(name);

    // Badges & size
    if (node.type === 'file') {
      const file = node.file;

      if (file.isBinary) {
        const badge = document.createElement('span');
        badge.className = 'badge badge-binary';
        badge.textContent = 'Bin';
        badge.title = 'Binärdatei — standardmäßig ausgeschlossen';
        row.appendChild(badge);
      }

      if (file.ignored) {
        wrapper.classList.add('is-ignored');
        row.title = 'Durch Filter ausgeschlossen';
      }

      const size = document.createElement('span');
      size.className = 'tree-size';
      size.textContent = Utils.formatBytes(file.size);
      row.appendChild(size);
    }

    wrapper.appendChild(row);

    // Children (directories)
    if (node.type === 'directory' && node.children.size > 0) {
      const childrenContainer = document.createElement('div');
      childrenContainer.className = 'tree-children';
      for (const child of this.sortedChildren(node)) {
        childrenContainer.appendChild(this.renderNode(child, depth + 1));
      }
      wrapper.appendChild(childrenContainer);
    }

    return wrapper;
  },

  /**
   * Get file type icon based on extension
   */
  getFileIcon(file) {
    const ext = file.ext;
    const color = this.getExtensionColor(ext);
    const icons = {
      js: 'M18.5 3h-13c-.8 0-1.5.7-1.5 1.5v13c0 .8.7 1.5 1.5 1.5h13c.8 0 1.5-.7 1.5-1.5v-13c0-.8-.7-1.5-1.5-1.5zM9 16.2V8.8h1.5v6h3v1.4H9z',
      ts: 'M4 4h16v16H4z M8 11h4v1.5h-1.5V17H10v-4.5H8z M14 11h4v1.5h-2V17h-1.5v-4.5H14z',
      json: 'M12 2l8 4v12l-8 4-8-4V6z',
      md: 'M4 5h16v14H4z M7 9l2 3h2l2-3 M13 9v6 M13 12h3',
      py: 'M12 2a5 5 0 0 0-5 5v3h5v1H5a5 5 0 0 0-5 5v2h5v-3a3 3 0 0 1 3-3h5a3 3 0 0 0 3-3V7a5 5 0 0 0-5-5z',
      html: 'M4 4l2 16h12l2-16H4z M8 8h8l-.5 4H9l.5 4h6',
      css: 'M4 4h16l-1.5 16L12 22l-6.5-2z M8 8h8l-.3 3H9l.2 2h5l-.3 3-2.7.8-2.7-.8-.2-2',
      png: 'M4 4h16v16H4z M6 16l4-6 3 4 2-2 3 4',
      pdf: 'M6 2h9l5 5v15H6z M9 12h6 M9 16h6',
      default: 'M6 2h9l5 5v15H6z M14 2v6h6',
    };

    const path = icons[ext] || icons.default;
    return `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="1.5"><path d="${path}"/></svg>`;
  },

  /**
   * Get color for file extension
   */
  getExtensionColor(ext) {
    const colors = {
      js: '#F7DF1E', ts: '#3178C6', json: '#F0B90B', md: '#8B949E',
      py: '#3776AB', html: '#E34F26', css: '#1572B6', png: '#A855F7',
      jpg: '#A855F7', jpeg: '#A855F7', gif: '#A855F7', pdf: '#EF4444',
      zip: '#F59E0B', xml: '#F59E0B', yaml: '#CB171E', yml: '#CB171E',
      sh: '#4EAA25', bash: '#4EAA25', sql: '#CC8C00',
    };
    return colors[ext] || '#6B7280';
  },

  /**
   * Check if all files in a directory are selected
   */
  isDirectorySelected(node) {
    const files = this.getDirectoryFiles(node);
    if (files.length === 0) return false;
    return files.every(f => f.selected && !f.ignored && !f.isBinary);
  },

  /**
   * Check if some (but not all) files in a directory are selected
   */
  isDirectoryIndeterminate(node) {
    const files = this.getDirectoryFiles(node).filter(f => !f.isBinary && !f.ignored);
    if (files.length === 0) return false;
    const selectedCount = files.filter(f => f.selected).length;
    return selectedCount > 0 && selectedCount < files.length;
  },

  /**
   * Get all file nodes under a directory
   */
  getDirectoryFiles(node) {
    const result = [];
    function walk(n) {
      for (const child of n.children.values()) {
        if (child.type === 'file') {
          result.push(child.file);
        } else {
          walk(child);
        }
      }
    }
    walk(node);
    return result;
  },

  /**
   * Handle checkbox change
   */
  handleCheckboxChange(node, checked) {
    if (node.type === 'file') {
      ZipHandler.setSelected(node.path, checked);
    } else {
      ZipHandler.setSelectedPrefix(node.path, checked);
    }
    this.render();
    if (this.onSelectionChange) this.onSelectionChange();
  },

  /**
   * Refresh tree (e.g., after filter changes)
   */
  refresh() {
    this.render();
  },
};
