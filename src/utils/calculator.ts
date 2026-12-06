export type CalcOperator = '+' | '-' | '×' | '÷';

const OPERATORS: ReadonlySet<string> = new Set(['+', '-', '×', '÷']);

export function isOperator(char: string): char is CalcOperator {
  return OPERATORS.has(char);
}

/**
 * Safely evaluates a basic arithmetic expression containing +, -, ×, ÷, and decimals.
 * Ignores a trailing operator for live preview (e.g., "15 + " -> 15).
 * Returns null if the expression is empty, invalid, or divides by zero.
 */
export function evaluateExpression(rawExpr: string): number | null {
  const cleaned = rawExpr.replace(/\s+/g, '');
  if (!cleaned) return null;

  // Strip trailing operator or trailing dot for live preview
  let expr = cleaned;
  while (expr.length > 0 && (isOperator(expr[expr.length - 1]) || expr[expr.length - 1] === '.')) {
    // Keep a single leading minus if that's all there is
    if (expr === '-') return null;
    expr = expr.slice(0, -1);
  }
  if (!expr) return null;

  // Tokenize into numbers and operators
  const tokens: Array<number | CalcOperator> = [];
  let i = 0;
  while (i < expr.length) {
    const ch = expr[i];
    // Handle leading negative or negative after operator
    const isUnaryMinus = ch === '-' && (tokens.length === 0 || typeof tokens[tokens.length - 1] === 'string');
    if (isUnaryMinus || (ch >= '0' && ch <= '9') || ch === '.') {
      let numStr = ch;
      i += 1;
      while (i < expr.length && ((expr[i] >= '0' && expr[i] <= '9') || expr[i] === '.')) {
        numStr += expr[i];
        i += 1;
      }
      const parsed = Number(numStr);
      if (!Number.isFinite(parsed)) return null;
      tokens.push(parsed);
    } else if (isOperator(ch)) {
      tokens.push(ch);
      i += 1;
    } else {
      return null;
    }
  }

  if (tokens.length === 0) return null;
  if (typeof tokens[tokens.length - 1] === 'string') {
    tokens.pop();
  }
  if (tokens.length === 0) return null;

  // First pass: multiplication and division
  const highPrec: Array<number | '+' | '-'> = [];
  let idx = 0;
  while (idx < tokens.length) {
    const token = tokens[idx];
    if (token === '×' || token === '÷') {
      const left = highPrec.pop();
      const right = tokens[idx + 1];
      if (typeof left !== 'number' || typeof right !== 'number') return null;
      if (token === '÷' && right === 0) return null;
      highPrec.push(token === '×' ? left * right : left / right);
      idx += 2;
    } else {
      highPrec.push(token);
      idx += 1;
    }
  }

  // Second pass: addition and subtraction
  let result = highPrec[0];
  if (typeof result !== 'number') return null;
  for (let j = 1; j < highPrec.length; j += 2) {
    const op = highPrec[j];
    const right = highPrec[j + 1];
    if (typeof right !== 'number') return null;
    if (op === '+') result += right;
    else if (op === '-') result -= right;
  }

  if (!Number.isFinite(result)) return null;
  return Math.round(result * 100) / 100;
}

export function formatExpressionDisplay(expr: string): string {
  return expr.replace(/([+\-×÷])/g, ' $1 ').replace(/\s+/g, ' ').trim();
}
