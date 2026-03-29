import {
  ArgumentMetadata,
  BadRequestException,
  Injectable,
  PipeTransform,
} from '@nestjs/common';
import sanitizeHtml from 'sanitize-html';

// Note: NO /g flag — stateful RegExp with /g maintains lastIndex across calls,
// causing alternating requests to bypass pattern matching.
const SQL_INJECTION_PATTERNS = [
  /(\b(SELECT|INSERT|UPDATE|DELETE|DROP|CREATE|ALTER|EXEC|UNION|FETCH|DECLARE|CAST|CONVERT)\b)/i,
  /(--|;|\/\*|\*\/|xp_|CHAR\(|NCHAR\()/i,
];

const XSS_PATTERNS = [
  /<script[\s\S]*?>[\s\S]*?<\/script>/i,
  /<iframe[\s\S]*?>[\s\S]*?<\/iframe>/i,
  /javascript:/i,
  /on\w+\s*=/i,
  /data:text\/html/i,
];

function sanitizeValue(value: unknown): unknown {
  if (typeof value === 'string') {
    // Strip HTML tags completely
    let sanitized = sanitizeHtml(value, {
      allowedTags: [],
      allowedAttributes: {},
    });

    // Check for SQL injection patterns
    for (const pattern of SQL_INJECTION_PATTERNS) {
      if (pattern.test(sanitized)) {
        throw new BadRequestException('Invalid input: potentially malicious content detected');
      }
    }

    // Check for XSS patterns
    for (const pattern of XSS_PATTERNS) {
      if (pattern.test(sanitized)) {
        throw new BadRequestException('Invalid input: potentially malicious content detected');
      }
    }

    return sanitized.trim();
  }

  if (Array.isArray(value)) {
    return value.map((item) => sanitizeValue(item));
  }

  if (value !== null && typeof value === 'object') {
    const sanitized: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      sanitized[key] = sanitizeValue(val);
    }
    return sanitized;
  }

  return value;
}

@Injectable()
export class SanitizationPipe implements PipeTransform {
  transform(value: unknown, _metadata: ArgumentMetadata): unknown {
    return sanitizeValue(value);
  }
}
