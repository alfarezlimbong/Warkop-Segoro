import fs from "fs";
import path from "path";

function main() {
  const inputPath = process.argv[2];
  const outputPath = process.argv[3];

  if (!inputPath || !outputPath) {
    console.error("Usage: node ua-tour-analyze.js <input.json> <output.json>");
    process.exit(1);
  }

  let data;
  try {
    data = JSON.parse(fs.readFileSync(inputPath, "utf8"));
  } catch (err) {
    console.error("Failed to read or parse input JSON:", err.message);
    process.exit(1);
  }

  const nodes = Array.isArray(data.nodes) ? data.nodes : [];
  const edges = Array.isArray(data.edges) ? data.edges : [];
  const layers = Array.isArray(data.layers) ? data.layers : [];

  const nodeMap = new Map();
  for (const n of nodes) {
    nodeMap.set(n.id, n);
  }

  // A & B: Fan-In and Fan-Out
  const fanInCount = new Map();
  const fanOutCount = new Map();
  for (const n of nodes) {
    fanInCount.set(n.id, 0);
    fanOutCount.set(n.id, 0);
  }

  for (const e of edges) {
    if (fanOutCount.has(e.source)) {
      fanOutCount.set(e.source, fanOutCount.get(e.source) + 1);
    }
    if (fanInCount.has(e.target)) {
      fanInCount.set(e.target, fanInCount.get(e.target) + 1);
    }
  }

  const fanInRanking = [...fanInCount.entries()]
    .map(([id, fanIn]) => ({
      id,
      fanIn,
      name: nodeMap.get(id)?.name || id,
    }))
    .sort((a, b) => b.fanIn - a.fanIn)
    .slice(0, 20);

  const fanOutRanking = [...fanOutCount.entries()]
    .map(([id, fanOut]) => ({
      id,
      fanOut,
      name: nodeMap.get(id)?.name || id,
    }))
    .sort((a, b) => b.fanOut - a.fanOut)
    .slice(0, 20);

  // C: Entry Point Candidates
  const entryFileNames = new Set([
    "index.ts", "index.js", "main.ts", "main.js", "app.ts", "app.js",
    "server.ts", "server.js", "mod.rs", "main.go", "main.py", "main.rs",
    "manage.py", "app.py", "wsgi.py", "asgi.py", "run.py", "__main__.py",
    "Application.java", "Main.java", "Program.cs", "config.ru", "index.php",
    "App.swift", "Application.kt", "main.cpp", "main.c",
    // Also support jsx/tsx/mjs equivalents if present, while keeping exact matches
    "main.jsx", "main.tsx", "App.jsx", "App.tsx", "index.jsx", "index.tsx"
  ]);

  const sortedFanOutVals = [...fanOutCount.values()].sort((a, b) => a - b);
  const fanOutTop10Threshold = sortedFanOutVals[Math.floor(sortedFanOutVals.length * 0.9)] ?? 0;

  const sortedFanInVals = [...fanInCount.values()].sort((a, b) => a - b);
  const fanInBottom25Threshold = sortedFanInVals[Math.floor(sortedFanInVals.length * 0.25)] ?? 0;

  const entryPointCandidates = [];
  for (const n of nodes) {
    let score = 0;
    const fp = (n.filePath || "").replace(/\\/g, "/");
    const depth = fp ? fp.split("/").length - 1 : 99;
    const name = n.name || path.basename(fp);

    if (n.type === "document") {
      if (fp === "README.md" || (name === "README.md" && depth === 0)) {
        score += 5;
      } else if (name.endsWith(".md") && depth === 0) {
        score += 2;
      }
    } else if (n.type === "file") {
      if (entryFileNames.has(name)) {
        score += 3;
      }
      if (depth <= 1) {
        score += 1;
      }
      if ((fanOutCount.get(n.id) || 0) >= fanOutTop10Threshold && fanOutTop10Threshold > 0) {
        score += 1;
      }
      if ((fanInCount.get(n.id) || 0) <= fanInBottom25Threshold) {
        score += 1;
      }
    }

    if (score > 0) {
      entryPointCandidates.push({
        id: n.id,
        type: n.type,
        score,
        name,
        filePath: fp,
        summary: n.summary || "",
      });
    }
  }

  entryPointCandidates.sort((a, b) => b.score - a.score);
  const top5EntryPoints = entryPointCandidates.slice(0, 5);

  // D: Dependency Chains (BFS from top code entry point)
  const topCodeEntry = entryPointCandidates.find((c) => c.type === "file") || nodes.find((n) => n.type === "file");
  const startNode = topCodeEntry ? topCodeEntry.id : null;

  const forwardAdj = new Map();
  for (const e of edges) {
    if (e.type === "imports" || e.type === "calls") {
      if (!forwardAdj.has(e.source)) forwardAdj.set(e.source, []);
      forwardAdj.get(e.source).push(e.target);
    }
  }

  const order = [];
  const depthMap = {};
  const byDepth = {};

  if (startNode) {
    const visited = new Set([startNode]);
    const queue = [{ id: startNode, depth: 0 }];
    while (queue.length > 0) {
      const { id, depth } = queue.shift();
      order.push(id);
      depthMap[id] = depth;
      if (!byDepth[depth]) byDepth[depth] = [];
      byDepth[depth].push(id);

      const neighbors = forwardAdj.get(id) || [];
      for (const next of neighbors) {
        if (!visited.has(next) && nodeMap.has(next)) {
          visited.add(next);
          queue.push({ id: next, depth: depth + 1 });
        }
      }
    }
  }

  // E: Non-Code File Inventory
  const nonCodeFiles = {
    documentation: [],
    infrastructure: [],
    data: [],
    config: [],
  };

  for (const n of nodes) {
    const item = { id: n.id, name: n.name, type: n.type, summary: n.summary || "" };
    if (n.type === "document") {
      nonCodeFiles.documentation.push(item);
    } else if (n.type === "service" || n.type === "pipeline" || n.type === "resource") {
      nonCodeFiles.infrastructure.push(item);
    } else if (n.type === "table" || n.type === "schema" || n.type === "endpoint") {
      nonCodeFiles.data.push(item);
    } else if (n.type === "config") {
      nonCodeFiles.config.push(item);
    }
  }

  // F: Tightly Coupled Clusters
  const directedPairs = new Set();
  const undirectedAdj = new Map();
  for (const e of edges) {
    if (e.type === "imports" || e.type === "calls") {
      directedPairs.add(`${e.source}->${e.target}`);
      if (!undirectedAdj.has(e.source)) undirectedAdj.set(e.source, new Set());
      if (!undirectedAdj.has(e.target)) undirectedAdj.set(e.target, new Set());
      undirectedAdj.get(e.source).add(e.target);
      undirectedAdj.get(e.target).add(e.source);
    }
  }

  const bidirPairs = [];
  for (const e of edges) {
    if ((e.type === "imports" || e.type === "calls") && e.source < e.target) {
      if (directedPairs.has(`${e.target}->${e.source}`)) {
        bidirPairs.push([e.source, e.target]);
      }
    }
  }

  const clusters = [];
  const seenClusterKeys = new Set();

  for (const [a, b] of bidirPairs) {
    const cluster = new Set([a, b]);
    let changed = true;
    while (changed && cluster.size < 5) {
      changed = false;
      const candidates = new Map();
      for (const member of cluster) {
        const neighbors = undirectedAdj.get(member) || new Set();
        for (const nbr of neighbors) {
          if (!cluster.has(nbr)) {
            candidates.set(nbr, (candidates.get(nbr) || 0) + 1);
          }
        }
      }
      for (const [cand, count] of candidates.entries()) {
        if (count >= 2 && cluster.size < 5) {
          cluster.add(cand);
          changed = true;
        }
      }
    }
    const sortedNodes = [...cluster].sort();
    const key = sortedNodes.join("|");
    if (!seenClusterKeys.has(key)) {
      seenClusterKeys.add(key);
      let edgeCount = 0;
      for (const e of edges) {
        if (cluster.has(e.source) && cluster.has(e.target)) {
          edgeCount++;
        }
      }
      clusters.push({ nodes: sortedNodes, edgeCount });
    }
  }

  clusters.sort((a, b) => b.edgeCount - a.edgeCount);
  const topClusters = clusters.slice(0, 10);

  // G: Layer List
  const layerSummary = {
    count: layers.length,
    list: layers.map((l) => ({
      id: l.id,
      name: l.name,
      description: l.description,
    })),
  };

  // H: Node Summary Index
  const nodeSummaryIndex = {};
  for (const n of nodes) {
    nodeSummaryIndex[n.id] = {
      name: n.name,
      type: n.type,
      summary: n.summary || "",
    };
  }

  const result = {
    scriptCompleted: true,
    entryPointCandidates: top5EntryPoints,
    fanInRanking,
    fanOutRanking,
    bfsTraversal: {
      startNode,
      order,
      depthMap,
      byDepth,
    },
    nonCodeFiles,
    clusters: topClusters,
    layers: layerSummary,
    nodeSummaryIndex,
    totalNodes: nodes.length,
    totalEdges: edges.length,
  };

  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  fs.writeFileSync(outputPath, JSON.stringify(result, null, 2), "utf8");
  console.log("Analysis complete:", nodes.length, "nodes,", edges.length, "edges.");
}

main();
