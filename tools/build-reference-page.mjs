// Assembles index.html from tools/page.template.html and the component partials.
// Usage (from the project root):  node tools/build-reference-page.mjs
// Replaces every <!-- @include NAME --> with components/NAME/NAME.html (recursively).
import {readFileSync, writeFileSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const INCLUDE = /<!--\s*@include\s+([\w-]+)\s*-->/g;

function expand(html, stack = []) {
  return html.replace(INCLUDE, (_, name) => {
    if (stack.includes(name)) throw new Error('Circular include: ' + [...stack, name].join(' -> '));
    const part = readFileSync(join(root, 'components', name, name + '.html'), 'utf8').trimEnd();
    return expand(part, [...stack, name]);
  });
}

const out = expand(readFileSync(join(root, 'tools', 'page.template.html'), 'utf8'));
writeFileSync(join(root, 'index.html'), out);
console.log('index.html written (' + out.length + ' bytes)');
