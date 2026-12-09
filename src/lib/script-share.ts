import { deflateRawSync, inflateRawSync } from 'zlib';
import { appCatalog } from '@/lib/apps';
import { registryAdapters } from '@/lib/registries';
import type { RegistryType } from '@/lib/registries/types';
import { isSafeRegistryResult } from '@/lib/registries/validation';
import { isValidVersion } from '@/lib/security';
import type { OS, Package, Shell } from '@/types';

const MAX_TOKEN_LENGTH = 8192;
const MAX_INFLATED_BYTES = 32 * 1024;
const MAX_ITEMS = 100;
const MAX_NOTE_LENGTH = 200;

const VALID_OS = new Set<OS>(['macos', 'linux']);
const VALID_SHELLS = new Set<Shell>(['bash', 'zsh', 'fish']);
const REGISTRY_PREFIXES: Array<{ prefix: string; registry: RegistryType }> = [
  { prefix: 'npm-', registry: 'npm' },
  { prefix: 'pypi-', registry: 'pypi' },
  { prefix: 'brew-', registry: 'homebrew' },
  { prefix: 'apt-', registry: 'apt' },
];

export interface StatelessShareItem {
  id: string;
  v?: string;
  n?: string;
}

export interface StatelessSharePayload {
  os: OS;
  shell: Shell;
  items: StatelessShareItem[];
}

export function isValidShareToken(token: string): boolean {
  return /^[A-Za-z0-9_-]{1,8192}$/.test(token);
}

function resolvePackageItem(item: StatelessShareItem): Package | null {
  const version = typeof item.v === 'string' && isValidVersion(item.v) ? item.v : undefined;
  const versionNote = typeof item.n === 'string' && item.n.trim()
    ? item.n.trim().slice(0, MAX_NOTE_LENGTH)
    : undefined;

  const catalogPkg = appCatalog.find((pkg) => pkg.id === item.id);
  if (catalogPkg) {
    return {
      ...catalogPkg,
      selectedVersion: version ?? catalogPkg.defaultVersion,
      ...(versionNote ? { versionNote } : {}),
    };
  }

  for (const { prefix, registry } of REGISTRY_PREFIXES) {
    if (!item.id.startsWith(prefix)) continue;
    const name = item.id.slice(prefix.length);
    const safeVersion = version ?? 'latest';
    if (!isSafeRegistryResult(registry, { name, version: safeVersion, description: '' })) {
      return null;
    }
    const pkg = registryAdapters[registry].toPackage({
      name,
      version: safeVersion,
      description: '',
    });
    return {
      ...pkg,
      selectedVersion: safeVersion,
      ...(versionNote ? { versionNote } : {}),
    };
  }

  return null;
}

/** Validates a client-submitted selection and resolves every package against the catalog or registries. */
export function parseSelection(input: unknown): { payload: StatelessSharePayload; packages: Package[] } | null {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return null;
  const record = input as Record<string, unknown>;

  if (typeof record.os !== 'string' || !VALID_OS.has(record.os as OS)) return null;
  if (typeof record.shell !== 'string' || !VALID_SHELLS.has(record.shell as Shell)) return null;
  if (!Array.isArray(record.items) || record.items.length > MAX_ITEMS) return null;

  const items: StatelessShareItem[] = [];
  const packages: Package[] = [];

  for (const rawItem of record.items) {
    if (!rawItem || typeof rawItem !== 'object' || Array.isArray(rawItem)) return null;
    const obj = rawItem as Record<string, unknown>;
    if (typeof obj.id !== 'string' || obj.id.length === 0 || obj.id.length > 140) return null;

    const item: StatelessShareItem = { id: obj.id };
    if (typeof obj.v === 'string' && obj.v.length > 0 && obj.v.length <= 50) {
      item.v = obj.v;
    }
    if (typeof obj.n === 'string' && obj.n.trim().length > 0) {
      item.n = obj.n.trim().slice(0, MAX_NOTE_LENGTH);
    }

    const resolved = resolvePackageItem(item);
    if (!resolved) return null;
    items.push(item);
    packages.push(resolved);
  }

  return {
    payload: {
      os: record.os as OS,
      shell: record.shell as Shell,
      items,
    },
    packages,
  };
}

export function encodeStatelessShare(payload: StatelessSharePayload): string {
  const compressed = deflateRawSync(Buffer.from(JSON.stringify(payload), 'utf-8'));
  return compressed.toString('base64url');
}

export function decodeStatelessShare(token: string): { os: OS; shell: Shell; packages: Package[] } | null {
  if (!isValidShareToken(token) || token.length > MAX_TOKEN_LENGTH) return null;
  try {
    const raw = inflateRawSync(Buffer.from(token, 'base64url'), {
      maxOutputLength: MAX_INFLATED_BYTES,
    }).toString('utf-8');
    const parsed = parseSelection(JSON.parse(raw));
    if (!parsed) return null;
    return {
      os: parsed.payload.os,
      shell: parsed.payload.shell,
      packages: parsed.packages,
    };
  } catch {
    return null;
  }
}
