import { parse } from '@babel/parser';
import traverseModule from '@babel/traverse';
import generateModule from '@babel/generator';
import * as t from '@babel/types';

const traverse = traverseModule as unknown as (node: t.Node, visitor: import('@babel/traverse').TraverseOptions) => void;
const generate = generateModule as unknown as (node: t.Node, options?: import('@babel/generator').GeneratorOptions) => { code: string };
const locLine = (node: t.Node) => node.loc?.start.line ?? 1;

export function instrumentJavaScript(code: string): string {
  const ast = parse(code, { sourceType: 'module', allowReturnOutsideFunction: false, errorRecovery: false });
  traverse(ast, {
    enter(path) {
      if (path.isImportDeclaration() || path.isExportDeclaration() || path.isWithStatement()) throw new Error('Imports, exports, and with statements are outside the supported teaching subset.');
    },
    Program: { exit(path) {
      path.node.body = path.node.body.flatMap((statement) => [t.expressionStatement(t.callExpression(t.memberExpression(t.identifier('__trace'), t.identifier('hit')), [t.numericLiteral(locLine(statement))])), statement]);
    } },
    BlockStatement: { exit(path) {
      path.node.body = path.node.body.flatMap((statement) => [t.expressionStatement(t.callExpression(t.memberExpression(t.identifier('__trace'), t.identifier('hit')), [t.numericLiteral(locLine(statement))])), statement]);
    } },
    VariableDeclaration(path) {
      if (path.parentPath.isForStatement()) return;
      const line = locLine(path.node);
      const notes = path.node.declarations.flatMap((declaration) => {
        if (!t.isIdentifier(declaration.id) || !declaration.init) return [];
        return [t.expressionStatement(t.callExpression(t.memberExpression(t.identifier('__trace'), t.identifier('set')), [t.stringLiteral(declaration.id.name), t.identifier(declaration.id.name), t.numericLiteral(line)]))];
      });
      if (notes.length) path.insertAfter(notes);
    },
    AssignmentExpression(path) {
      if (!t.isIdentifier(path.node.left)) return;
      const name = path.node.left.name;
      const line = locLine(path.node);
      const expression = t.cloneNode(path.node, true);
      path.replaceWith(t.callExpression(t.memberExpression(t.identifier('__trace'), t.identifier('assign')), [t.stringLiteral(name), expression, t.numericLiteral(line)]));
      path.skip();
    },
    UpdateExpression(path) {
      if (!t.isIdentifier(path.node.argument)) return;
      const name = path.node.argument.name;
      const line = locLine(path.node);
      const update = t.cloneNode(path.node, true);
      path.replaceWith(t.callExpression(t.memberExpression(t.identifier('__trace'), t.identifier('update')), [t.stringLiteral(name), t.arrowFunctionExpression([], update), t.arrowFunctionExpression([], t.identifier(name)), t.numericLiteral(line)]));
      path.skip();
    },
    IfStatement(path) {
      const line = locLine(path.node);
      path.node.test = t.callExpression(t.memberExpression(t.identifier('__trace'), t.identifier('condition')), [t.numericLiteral(line), t.arrowFunctionExpression([], path.node.test)]);
      if (!t.isBlockStatement(path.node.consequent)) path.node.consequent = t.blockStatement([path.node.consequent]);
      if (path.node.alternate && !t.isBlockStatement(path.node.alternate) && !t.isIfStatement(path.node.alternate)) path.node.alternate = t.blockStatement([path.node.alternate]);
    },
    WhileStatement(path) {
      const line = locLine(path.node);
      path.node.test = t.callExpression(t.memberExpression(t.identifier('__trace'), t.identifier('condition')), [t.numericLiteral(line), t.arrowFunctionExpression([], path.node.test)]);
      if (!t.isBlockStatement(path.node.body)) path.node.body = t.blockStatement([path.node.body]);
      path.node.body.body.unshift(t.expressionStatement(t.callExpression(t.memberExpression(t.identifier('__trace'), t.identifier('loop')), [t.numericLiteral(line)])));
    },
    ForStatement(path) {
      if (t.isVariableDeclaration(path.node.init)) {
        for (const declaration of path.node.init.declarations) {
          if (t.isIdentifier(declaration.id) && declaration.init) declaration.init = t.callExpression(t.memberExpression(t.identifier('__trace'), t.identifier('set')), [t.stringLiteral(declaration.id.name), declaration.init, t.numericLiteral(locLine(declaration))]);
        }
      }
      const line = locLine(path.node);
      if (path.node.test) {
        path.node.test = t.callExpression(t.memberExpression(t.identifier('__trace'), t.identifier('condition')), [t.numericLiteral(line), t.arrowFunctionExpression([], path.node.test)]);
      }
      if (!t.isBlockStatement(path.node.body)) path.node.body = t.blockStatement([path.node.body]);
      path.node.body.body.unshift(t.expressionStatement(t.callExpression(t.memberExpression(t.identifier('__trace'), t.identifier('loop')), [t.numericLiteral(line)])));
    },
    'ForInStatement|ForOfStatement'(path) {
      const node = path.node as t.ForInStatement | t.ForOfStatement;
      const line = locLine(node);
      if (!t.isBlockStatement(node.body)) node.body = t.blockStatement([node.body]);
      node.body.body.unshift(t.expressionStatement(t.callExpression(t.memberExpression(t.identifier('__trace'), t.identifier('loop')), [t.numericLiteral(line)])));
    },
    DoWhileStatement(path) {
      const line = locLine(path.node);
      path.node.test = t.callExpression(t.memberExpression(t.identifier('__trace'), t.identifier('condition')), [t.numericLiteral(line), t.arrowFunctionExpression([], path.node.test)]);
      if (!t.isBlockStatement(path.node.body)) path.node.body = t.blockStatement([path.node.body]);
      path.node.body.body.unshift(t.expressionStatement(t.callExpression(t.memberExpression(t.identifier('__trace'), t.identifier('loop')), [t.numericLiteral(line)])));
    },
    'FunctionDeclaration|FunctionExpression|ArrowFunctionExpression'(path) {
      const fn = path.node as t.Function;
      if (!t.isBlockStatement(fn.body)) return;
      const name = t.isFunctionDeclaration(fn) ? fn.id?.name ?? 'anonymous' : t.isFunctionExpression(fn) ? fn.id?.name ?? 'anonymous' : 'arrow';
      const line = locLine(fn);
      const originalBody = fn.body.body;
      const enter = t.expressionStatement(t.callExpression(t.memberExpression(t.identifier('__trace'), t.identifier('enter')), [t.stringLiteral(name), t.numericLiteral(line)]));
      const leave = t.expressionStatement(t.callExpression(t.memberExpression(t.identifier('__trace'), t.identifier('exit')), [t.stringLiteral(name), t.numericLiteral(line)]));
      fn.body.body = [t.tryStatement(t.blockStatement([enter, ...originalBody]), null, t.blockStatement([leave]))];
    }
  });
  return generate(ast, { comments: false, compact: false }).code;
}
