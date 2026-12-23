import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildFinancialSeriesCsv, escapeCsvCell } from '../src/lib/exportCsv.ts';
import { processFilings } from '../src/lib/processFilings.ts';

describe('Normalized CSV export and formula-injection protection', () => {
  it('neutralizes dangerous spreadsheet formula prefixes', () => {
    expect(escapeCsvCell('=SUM(A1:A2)')).toBe("'=SUM(A1:A2)");
    expect(escapeCsvCell('+cmd|"/C calc"!A0')).toBe('"\'+cmd|""/C calc""!A0"');
    expect(escapeCsvCell('-1+1')).toBe("'-1+1");
    expect(escapeCsvCell('@IMPORTXML()')).toBe("'@IMPORTXML()");
    expect(escapeCsvCell('\tfoo')).toBe("'\tfoo");
  });

  it('preserves real negative numbers cleanly and leaves missing values empty', () => {
    expect(escapeCsvCell(-310000)).toBe('-310000');
    expect(escapeCsvCell(null)).toBe('');
    expect(escapeCsvCell(undefined)).toBe('');
  });

  it('exports all 9 official financial years with exact INR and empty missing FY', () => {
    const raw = JSON.parse(readFileSync(resolve(process.cwd(), 'data/filings.json'), 'utf8'));
    const result = processFilings(raw);
    const csv = buildFinancialSeriesCsv(result.company.name, result.financialSeries);
    const lines = csv.split('\n');

    expect(lines).toHaveLength(10); // header + 9 FY rows
    const fy20 = lines.find((l) => l.includes(',2020-21,missing,'))!;
    expect(fy20).toBeDefined();
    // revenue_inr, profit_inr, profit_margin_pct cells must be empty (,,,), never 0
    expect(fy20).toContain(',2020-21,missing,,,,,');

    const fy24 = lines.find((l) => l.includes(',2024-25,reported,'))!;
    expect(fy24).toContain('112460000,10230000,9.0966');
  });
});
