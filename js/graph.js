const toRadians = (degrees) => (degrees * Math.PI) / 180;

export function haversine(a, b) {
  const earthRadius = 6371000;
  const dLat = toRadians(b.lat - a.lat);
  const dLng = toRadians(b.lng - a.lng);
  const lat1 = toRadians(a.lat);
  const lat2 = toRadians(b.lat);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * earthRadius * Math.asin(Math.sqrt(h));
}

export class Graph {
  constructor(nodes) {
    this.nodes = nodes;
    this.size = nodes.length;
    this.matrix = Array.from({ length: this.size }, () =>
      new Array(this.size).fill(Infinity),
    );
    for (let i = 0; i < this.size; i += 1) this.matrix[i][i] = 0;
  }

  static fromPoints(points) {
    const graph = new Graph(points);
    for (let i = 0; i < points.length; i += 1) {
      for (let j = i + 1; j < points.length; j += 1) {
        graph.setEdge(i, j, haversine(points[i], points[j]));
      }
    }
    return graph;
  }

  setEdge(from, to, weight) {
    this.matrix[from][to] = weight;
    this.matrix[to][from] = weight;
  }

  applyMatrix(matrix) {
    for (let i = 0; i < this.size; i += 1) {
      for (let j = 0; j < this.size; j += 1) {
        const value = matrix?.[i]?.[j];
        this.matrix[i][j] = Number.isFinite(value) ? value : Infinity;
      }
    }
    return this;
  }

  neighbors(node) {
    const result = [];
    for (let other = 0; other < this.size; other += 1) {
      if (other === node) continue;
      const weight = this.matrix[node][other];
      if (Number.isFinite(weight)) result.push({ node: other, weight });
    }
    return result;
  }

  bfs(start) {
    const visited = new Array(this.size).fill(false);
    const order = [];
    const queue = [start];
    visited[start] = true;

    while (queue.length) {
      const node = queue.shift();
      order.push(node);
      for (const { node: next } of this.neighbors(node)) {
        if (!visited[next]) {
          visited[next] = true;
          queue.push(next);
        }
      }
    }
    return order;
  }

  dfs(start) {
    const visited = new Array(this.size).fill(false);
    const order = [];
    const stack = [start];

    while (stack.length) {
      const node = stack.pop();
      if (visited[node]) continue;
      visited[node] = true;
      order.push(node);

      const neighbors = this.neighbors(node)
        .map((edge) => edge.node)
        .sort((a, b) => b - a);
      for (const next of neighbors) {
        if (!visited[next]) stack.push(next);
      }
    }
    return order;
  }

  dijkstra(start) {
    const dist = new Array(this.size).fill(Infinity);
    const prev = new Array(this.size).fill(null);
    const done = new Array(this.size).fill(false);
    dist[start] = 0;

    for (let iteration = 0; iteration < this.size; iteration += 1) {
      let node = -1;
      let best = Infinity;
      for (let i = 0; i < this.size; i += 1) {
        if (!done[i] && dist[i] < best) {
          best = dist[i];
          node = i;
        }
      }
      if (node === -1) break;
      done[node] = true;

      for (const { node: next, weight } of this.neighbors(node)) {
        if (done[next]) continue;
        const candidate = dist[node] + weight;
        if (candidate < dist[next]) {
          dist[next] = candidate;
          prev[next] = node;
        }
      }
    }

    const pathTo = (target) => {
      if (!Number.isFinite(dist[target])) return [];
      const path = [];
      let current = target;
      while (current !== null) {
        path.unshift(current);
        current = prev[current];
      }
      return path;
    };

    return { dist, prev, pathTo };
  }

  legsForOrder(start, order) {
    const legs = [];
    let current = start;
    let total = 0;

    for (const target of order) {
      const distance = this.matrix[current][target];
      legs.push({ from: current, to: target, distance });
      total += distance;
      current = target;
    }
    return { legs, total };
  }

  nearestNeighbor(start, targets) {
    const remaining = new Set(targets);
    const order = [];
    const legs = [];
    let total = 0;
    let current = start;

    while (remaining.size) {
      let chosen = null;
      let bestDistance = Infinity;

      for (const candidate of remaining) {
        const distance = this.matrix[current][candidate];
        if (distance < bestDistance) {
          bestDistance = distance;
          chosen = candidate;
        }
      }

      if (chosen === null) {
        chosen = remaining.values().next().value;
        bestDistance = this.matrix[current][chosen];
      }

      order.push(chosen);
      legs.push({ from: current, to: chosen, distance: bestDistance });
      total += bestDistance;
      remaining.delete(chosen);
      current = chosen;
    }

    return { order, legs, total };
  }
}
