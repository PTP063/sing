export function buildTreeFromFlatNodes(nodes, rootId = null) {
  const byId = new Map();
  const childrenByParent = new Map();

  for (const node of nodes) {
    byId.set(String(node._id), node);
    const parentKey = node.parentId ? String(node.parentId) : 'root';
    if (!childrenByParent.has(parentKey)) {
      childrenByParent.set(parentKey, []);
    }
    childrenByParent.get(parentKey).push(node);
  }

  const attachChildren = (node) => {
    const key = String(node._id);
    const children = (childrenByParent.get(key) || [])
      .sort((a, b) => {
        if (a.type !== b.type) {
          return a.type === 'directory' ? -1 : 1;
        }
        return a.name.localeCompare(b.name);
      })
      .map((child) => attachChildren(child));

    return {
      id: node._id,
      name: node.name,
      type: node.type,
      path: node.path,
      depth: node.depth,
      metadata: node.metadata,
      version: node.version,
      children,
    };
  };

  const roots = rootId
    ? [byId.get(String(rootId))].filter(Boolean)
    : childrenByParent.get('root') || [];

  return roots.map((node) => attachChildren(node));
}

export function normalizePath(path = '/') {
  if (!path || path === '/') return '/';
  return path.startsWith('/') ? path.replace(/\/+$/, '') || '/' : `/${path}`.replace(/\/+$/, '') || '/';
}
