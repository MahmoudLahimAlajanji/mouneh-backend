import { IsIn, IsInt,  Max, Min,} from 'class-validator';
import { CatalogQueryDto } from '../../common/catalog/catalog-query.dto';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

const boxSort = ['name', 'totalPrice', 'season', 'counter'] as const;

export class BoxQueryDto extends CatalogQueryDto {
  @IsIn(boxSort)
  @ApiPropertyOptional({ enum: [...boxSort], default: 'name', example: 'name' })
  sortBy: typeof boxSort[number] = 'name';
}

export class BoxItemDto {
  @IsInt()
  @Min(1)
  @Max(2_147_483_647)
  @ApiProperty({ example: 5 })
  itemId!: number;

  @IsInt()
  @Min(1)
  @Max(2_000_000_000)
  @ApiProperty({ example: 2, minimum: 1 })
  quantity!: number;
}