import { readFileSync } from 'node:fs';
import { transformWithEsbuild } from 'vite';
import { createElement, Fragment } from 'react';

// Compile production JSX while replacing only its imports with controlled boundaries.
export async function evaluateJsx(url, names, bindings) {
    const source = readFileSync(url, 'utf8')
        .replace(/^import [\s\S]*?;\r?\n/gm, '')
        .replace(/^export default .*;\r?$/gm, '')
        .replace(/export (const|function) /g, '$1 ');
    const { code } = await transformWithEsbuild(source, url.pathname, {
        loader: 'jsx', jsx: 'transform', jsxFactory: 'createElement', jsxFragment: 'Fragment',
    });
    return new Function('createElement', 'Fragment', ...Object.keys(bindings), `${code}\nreturn { ${names.join(', ')} };`)(createElement, Fragment, ...Object.values(bindings));
}
