import { Transform } from 'class-transformer';

export const moneyPattern = /^(?!0(?:\.0{1,2})?$)(?:0|[1-9]\d{0,7})(?:\.\d{1,2})?$/;

export function Trimmed() {
  return Transform(({ value }) => typeof value === 'string' ? value.trim() : value);
}

export function DecimalString() {
  return Transform(({ value }) => typeof value === 'number' && Number.isSafeInteger(Math.round(value * 100)) ? String(value) : value);
}
