import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buildTreeFromFlatNodes, normalizePath } from '../src/utils/tree.js';

describe('tree utilities', () => {
  it('normalizes paths', () => {
    assert.equal(normalizePath('/a/b/'), '/a/b');
    assert.equal(normalizePath('a/b'), '/a/b');
    assert.equal(normalizePath('/'), '/');
  });

  it('builds nested tree from flat nodes', () => {
    const nodes = [
      { _id: '1', parentId: null, name: 'root', type: 'directory', path: '/root', depth: 0, metadata: {}, version: 1 },
      { _id: '2', parentId: '1', name: 'src', type: 'directory', path: '/root/src', depth: 1, metadata: {}, version: 1 },
      { _id: '3', parentId: '2', name: 'index.js', type: 'file', path: '/root/src/index.js', depth: 2, metadata: {}, version: 1 },
    ];

    const tree = buildTreeFromFlatNodes(nodes);
    assert.equal(tree.length, 1);
    assert.equal(tree[0].name, 'root');
    assert.equal(tree[0].children[0].name, 'src');
    assert.equal(tree[0].children[0].children[0].name, 'index.js');
  });
});
