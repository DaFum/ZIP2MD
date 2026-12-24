#!/usr/bin/env node
/*
 * ZIP2MD single-file build.
 *
 * Assembles zip2md.html from index.html, css/styles.css, js/*.js and the
 * pinned vendor libraries in vendor/. No dependencies, no network access.
 *
 * Usage:
 *   node scripts/build-single-file.js          Regenerate zip2md.html
 *   node scripts/build-single-file.js --check  Verify zip2md.html is up to date
 */

const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const checkOnly = process.argv.includes('--check');

const VENDOR = {
  jszip: 'vendor/jszip-3.10.1.min.js',
  marked: 'vendor/marked-11.1.1.min.js',
  purify: 'vendor/purify-3.5.2.min.js',
};

const APP_SCRIPTS = ['utils', 'zip-handler', 'markdown-generator', 'file-tree', 'app'];

function read(rel) {
  return fs.readFileSync(path.join(root, rel), 'utf8');
}

// Make inline JS safe for HTML: "</script" would end the tag early and "<!--"
// would put the HTML parser into a escaped-script state. The identity escapes
// "\/" and "\!" are semantically neutral in JS strings and regex literals.
function escJs(code, label) {
  let out = code.replace(/<\/script/gi, '<\\/script');
  out = out.replace(/<!--/g, '<\\!--');
  if (out === code) return out;
  console.log(`  escaped HTML-sensitive sequences in ${label}`);
  return out;
}

function replaceOnce(html, regex, replacement, label) {
  if (!regex.test(html)) {
    throw new Error(`Build failed: pattern not found for ${label}`);
  }
  return html.replace(regex, replacement);
}

function build() {
  let html = read('index.html');

  // Offline single file: drop Google Fonts, system font fallbacks are used.
  html = html.replace(/\s*<link rel="preconnect"[^>]*>/g, '');
  html = html.replace(/\s*<link href="https:\/\/fonts\.googleapis\.com[^>]*>/g, '');

  html = replaceOnce(
    html,
    /\s*<link rel="stylesheet" href="css\/styles\.css">/,
    () => '\n  <style>\n' + read('css/styles.css') + '\n  </style>',
    'css/styles.css'
  );

  const cdn = (name, version, file) =>
    new RegExp('\\s*<script src="https://cdnjs\\.cloudflare\\.com/ajax/libs/' + name + '/' + version + '/' + file + '"></script>');

  html = replaceOnce(
    html,
    cdn('jszip', '3\\.10\\.1', 'jszip\\.min\\.js'),
    () => '\n  <script>\n' + escJs(read(VENDOR.jszip), VENDOR.jszip) + '\n  </script>',
    'jszip'
  );
  html = replaceOnce(
    html,
    cdn('marked', '11\\.1\\.1', 'marked\\.min\\.js'),
    () => '\n  <script>\n' + escJs(read(VENDOR.marked), VENDOR.marked) + '\n  </script>',
    'marked'
  );
  html = replaceOnce(
    html,
    cdn('dompurify', '3\\.5\\.2', 'purify\\.min\\.js'),
    () => '\n  <script>\n' + escJs(read(VENDOR.purify), VENDOR.purify) + '\n  </script>',
    'dompurify'
  );

  for (const name of APP_SCRIPTS) {
    html = replaceOnce(
      html,
      new RegExp('\\s*<script src="js/' + name + '\\.js"></script>'),
      () => '\n  <script>\n' + escJs(read('js/' + name + '.js'), 'js/' + name + '.js') + '\n  </script>',
      'js/' + name + '.js'
    );
  }

  html = html.replace('<!DOCTYPE html>', `<!DOCTYPE html>
<!--
  ZIP2MD — single-file build. All styles, scripts and libraries (JSZip, marked, DOMPurify)
  are inlined by scripts/build-single-file.js. Works fully offline: just open this file
  in any modern browser. No network requests, no server, 100% local processing.
  Do not edit manually — regenerate with: node scripts/build-single-file.js
-->`);

  // Sanity checks: no external references, balanced inline scripts.
  const external = html.match(/<(script|link)[^>]*(src|href)="(https?:|css\/|js\/)[^"]*"/g);
  if (external) {
    throw new Error('Build failed: external references remaining: ' + external.join(', '));
  }
  const open = (html.match(/<script>/g) || []).length;
  const close = (html.match(/<\/script>/g) || []).length;
  if (open !== close || open !== 3 + APP_SCRIPTS.length) {
    throw new Error(`Build failed: unbalanced inline scripts (${open} open / ${close} close)`);
  }

  return html;
}

try {
  const html = build();
  const target = path.join(root, 'zip2md.html');

  if (checkOnly) {
    if (!fs.existsSync(target)) {
      console.error('STALE: zip2md.html is missing — run: node scripts/build-single-file.js');
      process.exit(1);
    }
    if (fs.readFileSync(target, 'utf8') !== html) {
      console.error('STALE: zip2md.html differs from a fresh build — run: node scripts/build-single-file.js');
      process.exit(1);
    }
    console.log('OK: zip2md.html is in sync with sources');
  } else {
    fs.writeFileSync(target, html);
    console.log(`Written zip2md.html (${fs.statSync(target).size} bytes)`);
  }
} catch (err) {
  console.error(err.message);
  process.exit(1);
}
