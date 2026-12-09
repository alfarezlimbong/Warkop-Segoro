#!/usr/bin/env node
import fs from 'fs';
import path from 'path';

function main() {
  const args = process.argv.slice(2);
  if (args.length < 2) {
    console.error('Usage: node ua-arch-analyze.js <input.json> <output.json>');
    process.exit(1);
  }

  const [inputPath, outputPath] = args;
  let data;
  try {
    data = JSON.parse(fs.readFileSync(inputPath, 'utf8'));
  } catch (err) {
    console.error('Failed to read or parse input JSON:', err.message);
    process.exit(1);
  }

  const fileNodes = Array.isArray(data.fileNodes) ? data.fileNodes : [];
  const importEdges = Array.isArray(data.importEdges) ? data.importEdges : [];
  const allEdges = Array.isArray(data.allEdges) ? data.allEdges : [];

  const normPath = (p) => String(p || '').replace(/\\/g, '/').replace(/^\.\//, '');

  const nodeById = new Map();
  for (const n of fileNodes) {
    nodeById.set(n.id, n);
  }

  // A. Directory Grouping
  const paths = fileNodes.map((n) => normPath(n.filePath || n.name || n.id));
  const splitPaths = paths.map((p) => p.split('/').filter(Boolean));

  // Find common directory prefix (excluding filename)
  let commonPrefixSegs = [];
  if (splitPaths.length > 0) {
    const dirSegsList = splitPaths.map((segs) => (segs.length > 1 ? segs.slice(0, -1) : []));
    const first = dirSegsList[0];
    for (let i = 0; i < first.length; i++) {
      if (dirSegsList.every((d) => d[i] === first[i])) {
        commonPrefixSegs.push(first[i]);
      } else {
        break;
      }
    }
  }

  const hasSubdirs = splitPaths.some((segs) => segs.length - commonPrefixSegs.length > 1);
  const directoryGroups = {};
  const nodeToGroup = new Map();

  for (let i = 0; i < fileNodes.length; i++) {
    const node = fileNodes[i];
    const segs = splitPaths[i];
    const relSegs = segs.slice(commonPrefixSegs.length);
    let group;
    if (!hasSubdirs) {
      const fname = relSegs[relSegs.length - 1] || '';
      if (/\.test\.|\.spec\.|^test_/.test(fname)) group = 'test';
      else if (/\.config\.|tsconfig|package\.json/.test(fname)) group = 'config';
      else group = 'root';
    } else if (relSegs.length > 1) {
      group = relSegs[0];
    } else {
      group = 'root';
    }
    if (!directoryGroups[group]) directoryGroups[group] = [];
    directoryGroups[group].push(node.id);
    nodeToGroup.set(node.id, group);
  }

  // B. Node Type Grouping
  const nodeTypeGroups = {};
  for (const n of fileNodes) {
    const t = n.type || 'file';
    if (!nodeTypeGroups[t]) nodeTypeGroups[t] = [];
    nodeTypeGroups[t].push(n.id);
  }

  // C. Import Adjacency Matrix
  const fileFanIn = {};
  const fileFanOut = {};
  for (const n of fileNodes) {
    fileFanIn[n.id] = 0;
    fileFanOut[n.id] = 0;
  }

  const interGroupCounts = new Map();
  const groupTotalEdges = {};
  const groupInternalEdges = {};
  for (const g of Object.keys(directoryGroups)) {
    groupTotalEdges[g] = 0;
    groupInternalEdges[g] = 0;
  }

  for (const e of importEdges) {
    if (!nodeById.has(e.source) || !nodeById.has(e.target)) continue;
    fileFanOut[e.source] = (fileFanOut[e.source] || 0) + 1;
    fileFanIn[e.target] = (fileFanIn[e.target] || 0) + 1;

    const gFrom = nodeToGroup.get(e.source);
    const gTo = nodeToGroup.get(e.target);
    if (!gFrom || !gTo) continue;

    if (gFrom === gTo) {
      groupInternalEdges[gFrom] = (groupInternalEdges[gFrom] || 0) + 1;
      groupTotalEdges[gFrom] = (groupTotalEdges[gFrom] || 0) + 1;
    } else {
      groupTotalEdges[gFrom] = (groupTotalEdges[gFrom] || 0) + 1;
      groupTotalEdges[gTo] = (groupTotalEdges[gTo] || 0) + 1;
      const key = `${gFrom}|||${gTo}`;
      interGroupCounts.set(key, (interGroupCounts.get(key) || 0) + 1);
    }
  }

  // D. Cross-Category Dependency Analysis
  const crossMap = new Map();
  for (const e of allEdges) {
    const src = nodeById.get(e.source);
    const tgt = nodeById.get(e.target);
    if (!src || !tgt) continue;
    const key = `${src.type}|||${tgt.type}|||${e.type}`;
    crossMap.set(key, (crossMap.get(key) || 0) + 1);
  }
  const crossCategoryEdges = [];
  for (const [key, count] of crossMap.entries()) {
    const [fromType, toType, edgeType] = key.split('|||');
    crossCategoryEdges.push({ fromType, toType, edgeType, count });
  }
  crossCategoryEdges.sort((a, b) => b.count - a.count);

  // E. Inter-Group Import Frequency
  const interGroupImports = [];
  for (const [key, count] of interGroupCounts.entries()) {
    const [from, to] = key.split('|||');
    interGroupImports.push({ from, to, count });
  }
  interGroupImports.sort((a, b) => b.count - a.count);

  // F. Intra-Group Import Density
  const intraGroupDensity = {};
  for (const g of Object.keys(directoryGroups)) {
    const internalEdges = groupInternalEdges[g] || 0;
    const totalEdges = groupTotalEdges[g] || 0;
    intraGroupDensity[g] = {
      internalEdges,
      totalEdges,
      density: totalEdges > 0 ? Number((internalEdges / totalEdges).toFixed(3)) : 0,
    };
  }

  // G. Directory Pattern Matching
  const dirPatternMap = {
    routes: 'api', api: 'api', controllers: 'api', endpoints: 'api', handlers: 'api',
    controller: 'api', routers: 'api', blueprints: 'api', serializers: 'api',
    services: 'service', core: 'service', lib: 'service', domain: 'service', logic: 'service',
    signals: 'service', internal: 'service', composables: 'service', mailers: 'service',
    jobs: 'service', channels: 'service',
    models: 'data', db: 'data', data: 'data', persistence: 'data', repository: 'data',
    entities: 'data', migrations: 'data', entity: 'data', sql: 'data', database: 'data', schema: 'data',
    components: 'ui', views: 'ui', pages: 'ui', ui: 'ui', layouts: 'ui', screens: 'ui',
    middleware: 'middleware', plugins: 'middleware', interceptors: 'middleware', guards: 'middleware',
    utils: 'utility', helpers: 'utility', common: 'utility', shared: 'utility', tools: 'utility',
    templatetags: 'utility', pkg: 'utility',
    config: 'config', constants: 'config', env: 'config', settings: 'config', management: 'config', commands: 'config',
    __tests__: 'test', test: 'test', tests: 'test', spec: 'test', specs: 'test',
    types: 'types', interfaces: 'types', schemas: 'types', contracts: 'types', dtos: 'types',
    dto: 'types', request: 'types', response: 'types',
    hooks: 'hooks',
    store: 'state', state: 'state', reducers: 'state', actions: 'state', slices: 'state',
    assets: 'assets', static: 'assets', public: 'assets',
    cmd: 'entry', bin: 'entry',
    docs: 'documentation', documentation: 'documentation', wiki: 'documentation',
    deploy: 'infrastructure', deployment: 'infrastructure', infra: 'infrastructure', infrastructure: 'infrastructure',
    k8s: 'infrastructure', kubernetes: 'infrastructure', helm: 'infrastructure', charts: 'infrastructure',
    terraform: 'infrastructure', tf: 'infrastructure', docker: 'infrastructure',
    '.github': 'ci-cd', '.gitlab': 'ci-cd', '.circleci': 'ci-cd',
  };

  const patternMatches = {};
  for (const g of Object.keys(directoryGroups)) {
    const lower = g.toLowerCase();
    if (dirPatternMap[lower]) {
      patternMatches[g] = dirPatternMap[lower];
    }
  }

  // H. Deployment Topology Detection
  const infraFiles = [];
  let hasDockerfile = false;
  let hasCompose = false;
  let hasK8s = false;
  let hasTerraform = false;
  let hasCI = false;

  for (const n of fileNodes) {
    const p = normPath(n.filePath || n.name);
    const base = path.posix.basename(p).toLowerCase();
    if (base.startsWith('dockerfile')) {
      hasDockerfile = true;
      infraFiles.push(p);
    } else if (base.startsWith('docker-compose')) {
      hasCompose = true;
      infraFiles.push(p);
    } else if (/\.tf$|\.tfvars$/.test(base) || p.includes('/terraform/')) {
      hasTerraform = true;
      infraFiles.push(p);
    } else if (p.includes('/k8s/') || p.includes('/kubernetes/') || p.includes('/helm/')) {
      hasK8s = true;
      infraFiles.push(p);
    } else if (p.includes('.github/workflows/') || base === '.gitlab-ci.yml' || base === 'jenkinsfile') {
      hasCI = true;
      infraFiles.push(p);
    } else if (n.type === 'service' || n.type === 'pipeline' || base === 'render.yaml' || base === 'makefile') {
      infraFiles.push(p);
    }
  }

  // I. Data Pipeline Detection
  const schemaFiles = [];
  const migrationFiles = [];
  const dataModelFiles = [];
  const apiHandlerFiles = [];

  for (const n of fileNodes) {
    const p = normPath(n.filePath || n.name);
    const lower = p.toLowerCase();
    if (n.type === 'table' || n.type === 'schema' || /\.(sql|graphql|gql|proto|prisma)$/.test(lower)) {
      if (lower.includes('migration')) migrationFiles.push(p);
      else schemaFiles.push(p);
    } else if (lower.includes('/models/') || lower.includes('/entity/') || lower.includes('/entities/')) {
      dataModelFiles.push(p);
    } else if (lower.includes('/routes/') || lower.includes('/controllers/') || lower.includes('/api/') || lower.includes('/routers/')) {
      apiHandlerFiles.push(p);
    }
  }

  // J. Documentation Coverage
  const groupsWithDocsSet = new Set();
  for (const n of fileNodes) {
    if (n.type === 'document' || /\.md$|\.rst$/i.test(n.filePath || n.name || '')) {
      const g = nodeToGroup.get(n.id);
      if (g) groupsWithDocsSet.add(g);
    }
  }
  const allGroups = Object.keys(directoryGroups);
  const undocumentedGroups = allGroups.filter((g) => !groupsWithDocsSet.has(g));
  const docCoverage = {
    groupsWithDocs: groupsWithDocsSet.size,
    totalGroups: allGroups.length,
    coverageRatio: allGroups.length > 0 ? Number((groupsWithDocsSet.size / allGroups.length).toFixed(2)) : 0,
    undocumentedGroups,
  };

  // K. Dependency Direction
  const dependencyDirection = [];
  const seenPairs = new Set();
  for (const item of interGroupImports) {
    const pairKey = [item.from, item.to].sort().join('|||');
    if (seenPairs.has(pairKey)) continue;
    seenPairs.add(pairKey);
    const forward = interGroupCounts.get(`${item.from}|||${item.to}`) || 0;
    const backward = interGroupCounts.get(`${item.to}|||${item.from}`) || 0;
    if (forward >= backward) {
      dependencyDirection.push({ dependent: item.from, dependsOn: item.to });
    } else {
      dependencyDirection.push({ dependent: item.to, dependsOn: item.from });
    }
  }

  // File Stats
  const filesPerGroup = {};
  for (const [g, ids] of Object.entries(directoryGroups)) {
    filesPerGroup[g] = ids.length;
  }
  const nodeTypeCounts = {};
  for (const [t, ids] of Object.entries(nodeTypeGroups)) {
    nodeTypeCounts[t] = ids.length;
  }

  const result = {
    scriptCompleted: true,
    directoryGroups,
    nodeTypeGroups,
    crossCategoryEdges,
    interGroupImports,
    intraGroupDensity,
    patternMatches,
    deploymentTopology: {
      hasDockerfile,
      hasCompose,
      hasK8s,
      hasTerraform,
      hasCI,
      infraFiles,
    },
    dataPipeline: {
      schemaFiles,
      migrationFiles,
      dataModelFiles,
      apiHandlerFiles,
    },
    docCoverage,
    dependencyDirection,
    fileStats: {
      totalFileNodes: fileNodes.length,
      filesPerGroup,
      nodeTypeCounts,
    },
    fileFanIn,
    fileFanOut,
  };

  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  fs.writeFileSync(outputPath, JSON.stringify(result, null, 2));
}

main();
