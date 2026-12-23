import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const EXPECTED_BYTE_LENGTH = 3164;
const EXPECTED_SHA256 = 'BA2E47F2F4185975D3F34483F1397BAF8E0A6DB06C57D84D1BADDD862DADFF1C';

describe('Source data integrity', () => {
  it('preserves data/filings.json byte-for-byte', () => {
    const filePath = resolve(process.cwd(), 'data/filings.json');
    const bytes = readFileSync(filePath);
    const sha256 = createHash('sha256').update(bytes).digest('hex').toUpperCase();

    expect(bytes.byteLength).toBe(EXPECTED_BYTE_LENGTH);
    expect(sha256).toBe(EXPECTED_SHA256);
  });
});
