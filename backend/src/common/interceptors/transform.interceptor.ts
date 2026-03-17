import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

export interface TransformedResponse<T> {
  data: T;
  meta?: Record<string, unknown>;
  timestamp: string;
}

@Injectable()
export class TransformInterceptor<T>
  implements NestInterceptor<T, TransformedResponse<T>>
{
  intercept(
    _context: ExecutionContext,
    next: CallHandler<T>,
  ): Observable<TransformedResponse<T>> {
    return next.handle().pipe(
      map((data) => {
        // If response already has { data, meta } shape, wrap it properly
        if (
          data !== null &&
          typeof data === 'object' &&
          'data' in (data as object) &&
          'meta' in (data as object)
        ) {
          const shaped = data as unknown as { data: unknown; meta: Record<string, unknown> };
          return {
            data: shaped.data as T,
            meta: shaped.meta,
            timestamp: new Date().toISOString(),
          };
        }
        return {
          data,
          timestamp: new Date().toISOString(),
        };
      }),
    );
  }
}
