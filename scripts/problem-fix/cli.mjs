#!/usr/bin/env node
// Usage: node scripts/problem-fix/cli.mjs <step> [--round N]
// Steps (see .github/workflows/problem-fix.yml): brief, prepare, open-pr, gate, push-round, merge, live, docs-pr, result.
import { createShell } from './shell.mjs';
import { brief, createContext, docsPr, gate, live, merge, openPr, prepare, pushRound, result } from './pipeline.mjs';

const steps = {
  brief,
  prepare,
  'open-pr': openPr,
  gate: (ctx, args) => gate(ctx, { round: Number(args.round ?? 1) }),
  'push-round': pushRound,
  merge,
  live,
  'docs-pr': docsPr,
  result,
};

function parse(argv) {
  const [step, ...rest] = argv;
  const args = {};
  for (let i = 0; i < rest.length; i += 2) args[rest[i].replace(/^--/, '')] = rest[i + 1];
  return { step, args };
}

const { step, args } = parse(process.argv.slice(2));
if (!steps[step]) {
  console.error(`Unknown step «${step}». Steps: ${Object.keys(steps).join(', ')}`);
  process.exit(2);
}
const sh = createShell();
try {
  await steps[step](createContext({ sh }), args);
} catch (error) {
  // The message is ours or git's / gh's, with every token hidden; never the problem's text.
  console.error(`problem-fix ${step}: ${sh.redact(error?.message ?? String(error))}`);
  process.exit(1);
}
