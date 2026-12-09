import fs from 'node:fs';
import path from 'node:path';
import {
  ProductionTelemetrySchema,
  type ProductionTelemetry,
} from '../../contracts/telemetry.schema.ts';

export function buildProductionTelemetry(
  input: Omit<ProductionTelemetry, 'schemaVersion' | 'createdAt'>,
): ProductionTelemetry {
  return ProductionTelemetrySchema.parse({
    schemaVersion: '1.0',
    createdAt: new Date().toISOString(),
    ...input,
  });
}

export function writeTelemetryReport(outPath: string, telemetry: ProductionTelemetry): void {
  const validated = ProductionTelemetrySchema.parse(telemetry);
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, `${JSON.stringify(validated, null, 2)}\n`, 'utf8');
}
