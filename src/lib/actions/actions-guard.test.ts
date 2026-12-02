import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import { describe, expect, it } from "vitest";

/**
 * Every exported server action is a public endpoint, so each one has to decide
 * who may call it. require-admin.test.ts proves the guards work; this proves
 * the actions actually call them, so a new action can't ship unguarded by
 * accident.
 *
 * An action passes when it either
 *   - starts with `const gate = await requireAdmin()` (or requireAnyAdmin())
 *     immediately followed by `if (!gate.ok) return …`, or
 *   - calls getCallerAdmin() directly (for actions that must degrade
 *     differently from an ActionResult, e.g. returning []).
 * Anything else must be listed in ALLOWED_WITHOUT_GUARD with a reason.
 */
const ALLOWED_WITHOUT_GUARD: Record<string, string> = {
  "auth.ts#loginWithPassword": "Runs before anyone is signed in; it is the sign-in.",
  "password-reset.ts#requestPasswordReset": "Runs before sign-in; answers identically whether or not the email is an admin's.",
  "login-verification.ts#resendLoginCode":
    "Acts on a session that is still pending verification, which the guards refuse by design.",
  "login-verification.ts#submitLoginCode":
    "Acts on a session that is still pending verification, which the guards refuse by design.",
  "login-verification.ts#signOutOfPendingLogin": "Signs out the caller's own session; touches no data.",
  "dashboard.ts#fetchCategoryPerformance": "Read-only pass-through to data the dashboard already shows; relies on RLS.",
  "dashboard.ts#fetchReviewsByArea": "Read-only pass-through to data the dashboard already shows; relies on RLS.",
};

const STRICT_GUARDS = new Set(["requireAdmin", "requireAnyAdmin"]);
const DIRECT_GUARD = "getCallerAdmin";

interface ActionInfo {
  id: string;
  guarded: boolean;
}

const dir = dirname(fileURLToPath(import.meta.url));
const problems: string[] = [];
const actions: ActionInfo[] = [];

function isExported(node: ts.Node) {
  return ts.canHaveModifiers(node) && ts.getModifiers(node)?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword);
}

function calleeName(expr: ts.Expression): string | null {
  return ts.isCallExpression(expr) && ts.isIdentifier(expr.expression) ? expr.expression.text : null;
}

/** `const gate = await requireAdmin();` immediately followed by `if (!gate.ok) …`. */
function hasCheckedStrictGuard(body: ts.Block) {
  const { statements } = body;
  return statements.some((statement, i) => {
    if (!ts.isVariableStatement(statement)) return false;
    return statement.declarationList.declarations.some((decl) => {
      const init = decl.initializer;
      if (!init || !ts.isAwaitExpression(init) || !ts.isIdentifier(decl.name)) return false;
      const name = calleeName(init.expression);
      if (!name || !STRICT_GUARDS.has(name)) return false;

      const next = statements[i + 1];
      if (!next || !ts.isIfStatement(next)) return false;
      const test = next.expression;
      return (
        ts.isPrefixUnaryExpression(test) &&
        test.operator === ts.SyntaxKind.ExclamationToken &&
        ts.isPropertyAccessExpression(test.operand) &&
        ts.isIdentifier(test.operand.expression) &&
        test.operand.expression.text === decl.name.text &&
        test.operand.name.text === "ok"
      );
    });
  });
}

function callsDirectGuard(node: ts.Node): boolean {
  if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === DIRECT_GUARD) return true;
  return ts.forEachChild(node, callsDirectGuard) ?? false;
}

function analyse(file: string, source: ts.SourceFile) {
  const first = source.statements[0];
  const hasUseServer =
    first && ts.isExpressionStatement(first) && ts.isStringLiteral(first.expression) && first.expression.text === "use server";
  if (!hasUseServer) problems.push(`${file}: missing "use server" directive, so its exports are not actions`);

  const record = (name: string, body: ts.ConciseBody | undefined) => {
    const guarded =
      !!body && ((ts.isBlock(body) && hasCheckedStrictGuard(body)) || callsDirectGuard(body));
    actions.push({ id: `${file}#${name}`, guarded });
  };

  for (const statement of source.statements) {
    if (ts.isFunctionDeclaration(statement) && isExported(statement)) {
      if (!statement.name) problems.push(`${file}: anonymous/default export is not supported by this check`);
      else record(statement.name.text, statement.body);
    } else if (ts.isVariableStatement(statement) && isExported(statement)) {
      for (const decl of statement.declarationList.declarations) {
        const init = decl.initializer;
        if (init && (ts.isArrowFunction(init) || ts.isFunctionExpression(init)) && ts.isIdentifier(decl.name)) {
          record(decl.name.text, init.body);
        } else {
          problems.push(`${file}: exported value "${decl.name.getText(source)}" is not a function`);
        }
      }
    } else if (ts.isExportAssignment(statement) || (ts.isExportDeclaration(statement) && !statement.isTypeOnly)) {
      problems.push(`${file}: "${statement.getText(source).slice(0, 40)}…" re-exports are not supported by this check`);
    }
  }
}

for (const file of readdirSync(dir).filter((f) => f.endsWith(".ts") && !f.endsWith(".test.ts"))) {
  const text = readFileSync(join(dir, file), "utf8");
  analyse(file, ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true));
}

describe("server actions are guarded", () => {
  it("found the actions it is meant to check", () => {
    // A wrong path or a parser change must not turn this suite into a no-op.
    expect(actions.length).toBeGreaterThan(15);
  });

  it("only uses export forms this check understands", () => {
    expect(problems).toEqual([]);
  });

  it.each(actions.map((a) => [a.id, a] as const))("%s", (id, action) => {
    if (id in ALLOWED_WITHOUT_GUARD) {
      expect(action.guarded, `${id} is allow-listed but now calls a guard — remove it from ALLOWED_WITHOUT_GUARD`).toBe(false);
    } else {
      expect(
        action.guarded,
        `${id} must start with \`const gate = await requireAdmin();\` + \`if (!gate.ok) return gate;\` ` +
          `(or requireAnyAdmin / getCallerAdmin). If it is deliberately open, add it to ALLOWED_WITHOUT_GUARD with a reason.`,
      ).toBe(true);
    }
  });

  it("has no stale allow-list entries", () => {
    const existing = new Set(actions.map((a) => a.id));
    expect(Object.keys(ALLOWED_WITHOUT_GUARD).filter((id) => !existing.has(id))).toEqual([]);
  });
});
