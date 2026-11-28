import { BadRequestException, Injectable, PipeTransform } from '@nestjs/common';

export function parseEntityId(value: unknown): number | undefined {
  if (typeof value === 'string') {
    if (!/^[1-9]\d{0,9}$/.test(value)) return undefined;
    value = Number(value);
  }
  return typeof value === 'number' && Number.isInteger(value) && value > 0 && value <= 2_147_483_647
    ? value
    : undefined;
}

@Injectable()
export class ParseIdPipe implements PipeTransform<string | number, number> {
  transform(value: string | number): number {
    const id = parseEntityId(value);
    if (id === undefined) throw new BadRequestException('The ID must be a positive integer.');
    return id;
  }
}
