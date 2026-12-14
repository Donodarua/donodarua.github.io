// Small structural diff for JSON values: the host sends only what changed in the game state.
// A patch is a list of operations applied in order; paths are lists of keys / array indexes.

export type PatchPath = (string | number)[];

export type PatchOp =
  /** Set the value at the path (creating the key if needed). */
  | { p: PatchPath; v: unknown }
  /** Delete the object key at the path. */
  | { p: PatchPath; d: 1 }
  /** Resize the array at the path to this length (after setting the items). */
  | { p: PatchPath; n: number };

type Json = unknown;

function isObject(value: Json): value is Record<string, Json> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Operations that turn `before` into `after`. Both must be plain JSON. */
export function diff(before: Json, after: Json, path: PatchPath = [], ops: PatchOp[] = []): PatchOp[] {
  if (before === after) return ops;
  if (Array.isArray(before) && Array.isArray(after)) {
    const shared = Math.min(before.length, after.length);
    for (let i = 0; i < shared; i++) diff(before[i], after[i], [...path, i], ops);
    for (let i = shared; i < after.length; i++) ops.push({ p: [...path, i], v: after[i] });
    if (after.length < before.length) ops.push({ p: path, n: after.length });
    return ops;
  }
  if (isObject(before) && isObject(after)) {
    for (const key of Object.keys(before)) {
      if (!(key in after)) ops.push({ p: [...path, key], d: 1 });
    }
    for (const key of Object.keys(after)) {
      if (key in before) diff(before[key], after[key], [...path, key], ops);
      else ops.push({ p: [...path, key], v: after[key] });
    }
    return ops;
  }
  ops.push({ p: path, v: after });
  return ops;
}

/**
 * Applies the operations to a copy of `value` (the original is never changed). Unchanged
 * branches are shared with the original, so React only re-renders what really changed.
 */
export function applyPatch<T>(value: T, ops: readonly PatchOp[]): T {
  let root: Json = value;
  for (const op of ops) root = applyOp(root, op, 0);
  return root as T;
}

function applyOp(node: Json, op: PatchOp, depth: number): Json {
  if (depth === op.p.length) {
    if ('v' in op) return op.v;
    if ('n' in op) {
      if (!Array.isArray(node)) throw new Error('Patch: not an array');
      return node.slice(0, op.n);
    }
    throw new Error('Patch: cannot delete the root');
  }
  const key = op.p[depth]!;
  const last = depth === op.p.length - 1;
  if (Array.isArray(node)) {
    if (typeof key !== 'number') throw new Error('Patch: bad array index');
    const copy = node.slice();
    copy[key] = applyOp(node[key], op, depth + 1);
    return copy;
  }
  if (!isObject(node)) throw new Error('Patch: path not found');
  const copy: Record<string, Json> = { ...node };
  if (last && 'd' in op) {
    delete copy[String(key)];
    return copy;
  }
  copy[String(key)] = applyOp(node[String(key)], op, depth + 1);
  return copy;
}
