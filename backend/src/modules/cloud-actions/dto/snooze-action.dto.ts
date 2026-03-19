import { IsIn, IsNumber } from 'class-validator';

export class SnoozeActionDto {
  @IsNumber()
  @IsIn([1, 3, 7])
  days!: number;
}
