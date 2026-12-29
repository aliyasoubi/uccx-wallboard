// @ts-check
const eslint = require('@eslint/js');
const tseslint = require('typescript-eslint');
const angular = require('angular-eslint');

// The folders of the wallboard, from the bottom up: each may only use what stands before it
// (docs/ARCHITECTURE.md §1). Two that use each other can only be understood, tested and
// changed together.
const LAYERS = [
  'core/models',
  'core/policies',
  'core/resources',
  'core/metrics',
  'core/config',
  'core/cards',
  'core/data-access',
  'core/memory',
  'core/state',
  'shared',
  'modules',
  'board',
];
// What gets its numbers from outside, so that it can be shown with any.
const WITHOUT_STORE = ['shared', 'modules'];
// The admin makes settings, and has no board and no live data. Its preview is a page of the
// wallboard itself.
const NOT_FOR_ADMIN = ['core/data-access', 'core/memory', 'core/state', 'modules', 'board'];

const layerRules = [
  ...LAYERS.map((layer, index) => {
    const forbidden = LAYERS.slice(index + 1);
    if (WITHOUT_STORE.includes(layer)) forbidden.push('core/data-access', 'core/state');
    return without([`src/app/${layer}/**/*.ts`], layer, [...forbidden, 'admin']);
  }),
  without(['src/*.ts', 'src/environments/*.ts', 'src/app/*.ts'], 'The wallboard', ['admin']),
  without(['src/admin/**/*.ts'], 'The admin', NOT_FOR_ADMIN),
];

function without(files, name, forbidden) {
  const patterns = [
    {
      group: forbidden.map((other) => `**/${other.replace('core/', '')}/**`),
      message: `${name} must not depend on this folder: see eslint.config.js.`,
    },
  ];
  return { files, rules: { 'no-restricted-imports': ['error', { patterns }] } };
}

// `npm run lint` (package.json) has had no config at all to run against —
// ESLint 9 requires a flat eslint.config.js and none existed, so the
// command failed outright with "ESLint couldn't find an eslint.config.js"
// rather than running any rules. This is the first one, built from the
// angular-eslint + typescript-eslint versions already in devDependencies
// (no new packages added).
module.exports = tseslint.config(
  {
    files: ['**/*.ts'],
    extends: [
      eslint.configs.recommended,
      ...tseslint.configs.recommended,
      ...angular.configs.tsRecommended,
    ],
    processor: angular.processInlineTemplates,
    rules: {
      // Matches every component's actual selector prefix/casing in this
      // repo (app-kebab-case for components, appCamelCase for directives).
      '@angular-eslint/directive-selector': [
        'error',
        { type: 'attribute', prefix: 'app', style: 'camelCase' },
      ],
      '@angular-eslint/component-selector': [
        'error',
        { type: 'element', prefix: 'app', style: 'kebab-case' },
      ],
    },
  },
  ...layerRules,
  {
    files: ['**/*.html'],
    extends: [...angular.configs.templateRecommended, ...angular.configs.templateAccessibility],
    rules: {},
  },
  {
    ignores: ['**/dist/**', '**/coverage/**', '.angular/**', '.claude/worktrees/**'],
  },
);
