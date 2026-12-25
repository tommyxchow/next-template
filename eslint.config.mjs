import eslintJs from '@eslint/js'
import next from 'eslint-config-next/core-web-vitals'
import betterTailwindcss from 'eslint-plugin-better-tailwindcss'
import jsxA11y from 'eslint-plugin-jsx-a11y'
import reactYouMightNotNeedAnEffect from 'eslint-plugin-react-you-might-not-need-an-effect'
import { defineConfig, globalIgnores } from 'eslint/config'
import tseslint from 'typescript-eslint'

// `bun run lint` fails on warnings too, so every rule that is on can block a commit.
// Leave out what `bun check` or `bun fmt` already reports.

const clientFile = "Program:has(> ExpressionStatement[directive='use client'])"

const isLength = (path) => `[${path}.property.name=/^(length|size)$/]`

const button = 'JSXElement[openingElement.name.name=/^[Bb]utton$/]'

const emptyCatch = {
  selector:
    "CallExpression[callee.property.name='catch'] > :function[body.type='BlockStatement'][body.body.length=0]",
  message:
    'This hides the error. Handle it, log it, or let it reach the caller.',
}

// Mistakes that no plugin here catches, or that one reports wrongly. Each selector is one mistake.
const banned = [
  emptyCatch,
  {
    selector: `${clientFile} MemberExpression[object.object.name='process'][object.property.name='env'][property.name!=/^(NEXT_PUBLIC_|NODE_ENV$)/]`,
    message:
      'This variable is undefined in the browser. Read it in a Server Component, Server Action, or route handler. Only NEXT_PUBLIC_ variables reach client files, and those are public.',
  },
  {
    selector: `${clientFile} VariableDeclarator[id.type='ObjectPattern'][init.object.name='process'][init.property.name='env']`,
    message:
      'This is undefined in the browser, where only a full `process.env.NEXT_PUBLIC_NAME` is filled in.',
  },
  // Next's own rule only sees a default export
  {
    selector: `${clientFile} :matches(FunctionDeclaration[async=true][id.name=/^[A-Z]/], VariableDeclarator[id.name=/^[A-Z][a-z]/] > ArrowFunctionExpression[async=true])`,
    message:
      "A Client Component can't be async. Fetch in a Server Component and pass the data down.",
  },
  // `list.length`, `list?.length`, and either one in a chain of `&&`
  {
    selector: `:matches(JSXElement, JSXFragment) > JSXExpressionContainer > LogicalExpression[operator='&&']:matches(${isLength('left')}, ${isLength('left.expression')}, [left.type='LogicalExpression']:matches(${['left.left', 'left.left.expression', 'left.right', 'left.right.expression'].map(isLength).join(', ')}))`,
    message:
      'This shows a 0 when the list is empty. Compare it: `length > 0 &&`.',
  },
  // Next's own rule misses every App Router page except the top-level one.
  // Files, /api routes, downloads, and new tabs do need a plain <a>.
  {
    selector:
      "JSXOpeningElement[name.name='a']:not(:has(> JSXAttribute[name.name=/^(download|target)$/])) > JSXAttribute[name.name='href'] :matches(Literal[value=/^\\x2F(?!\\x2F|api\\x2F)[^.]*$/], TemplateLiteral:not(:has(TemplateElement[value.raw=/\\./])) > TemplateElement:first-child[value.raw=/^\\x2F(?!\\x2F|api\\x2F)/])",
    message: 'Use `Link` from next/link, since <a> reloads the whole app.',
  },
  // Next's own rule bans every <img>, but next/image bills per call on Cloudflare
  {
    selector:
      "JSXOpeningElement[name.name='img']:not(:has(> JSXSpreadAttribute, > JSXAttribute[name.name='srcSet'], > JSXAttribute[name.name='src'][value.value=/\\.svg$/]))",
    message:
      'This sends one full-size file to every screen. Give it a `srcSet` of pre-sized webp files, or use next/image.',
  },
  // Skips a button with text, a value that could be text, or a child with props an icon doesn't take
  {
    selector: `${button}:has(> JSXElement, > JSXExpressionContainer):not(:has(${[
      'JSXText[value=/\\S/]',
      "JSXElement > JSXExpressionContainer > :not(JSXEmptyExpression, ConditionalExpression[consequent.type='JSXElement'][alternate.type='JSXElement'], LogicalExpression[right.type='JSXElement'])",
      'JSXSpreadAttribute',
      'JSXAttribute[name.name=/^(aria-label|aria-labelledby|title|alt|render)$/]',
      `${button} JSXElement[openingElement.name.name=/^[A-Z]/] > JSXOpeningElement > JSXAttribute[name.name!=/^(className|size|color|strokeWidth|aria-hidden)$/]`,
    ].join(', ')}))`,
    message:
      'A screen reader has no name for this icon button. Add an `aria-label`.',
  },
  {
    selector: "ExpressionStatement > CallExpression[callee.name='expect']",
    message: 'This checks nothing. Add a matcher, like `.toBe(...)`.',
  },
]

// An `eslint-disable` that names no rule turns off every rule above, so it has to say which and why.
// `/* eslint some-rule: off */` covers a whole file with no reason, so it isn't allowed.
// It reports at line 0 because a disable comment can't silence that line.
const explainDisable = {
  create: (context) => ({
    Program() {
      for (const { loc, type, value } of context.sourceCode.getAllComments()) {
        const isConfig = type === 'Block' && /^\s*eslint\s/.test(value)
        const isDisable = /^\s*eslint-disable/.test(value)
        const isExplained =
          /^\s*eslint-disable(-next-line|-line)?\s+[@\w].*\s--\s+\S/s.test(
            value,
          )
        if (isConfig || (isDisable && !isExplained)) {
          context.report({
            loc: { line: 0, column: 0 },
            message: `Line ${loc.start.line}: name the rule and the reason, like \`eslint-disable-next-line react/no-danger -- sanitized above\`.`,
          })
        }
      }
    },
  }),
}

export default defineConfig(
  globalIgnores([
    '.next/',
    '.open-next/',
    '.wrangler/',
    'out/**',
    'build/**',
    '.claude/',
    'next-env.d.ts',
    'cloudflare-env.d.ts',
  ]),

  eslintJs.configs.recommended,

  // Next.js, React, hooks and React Compiler rules, and the `import` plugin
  ...next,

  {
    files: ['**/*.{ts,tsx}'],
    plugins: {
      'better-tailwindcss': betterTailwindcss,
      local: { rules: { 'explain-disable': explainDisable } },
    },
    languageOptions: {
      parser: tseslint.parser,
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    settings: {
      'better-tailwindcss': {
        entryPoint: 'src/app/globals.css',
      },
    },
    extends: [
      tseslint.configs.recommendedTypeChecked,
      reactYouMightNotNeedAnEffect.configs.recommended,
    ],
    rules: {
      // Alt text, labels, valid ARIA, keyboard access. eslint-config-next loads the plugin.
      ...jsxA11y.flatConfigs.recommended.rules,

      'local/explain-disable': 'error',
      'no-restricted-syntax': ['error', ...banned],
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: 'next/router',
              message: 'This is the Pages Router. Use next/navigation.',
            },
            {
              name: 'next/head',
              message:
                'This does nothing in the App Router. Export `metadata`.',
            },
          ],
        },
      ],
      eqeqeq: ['error', 'always', { null: 'ignore' }],
      // Debug logs that were left in
      'no-console': ['error', { allow: ['warn', 'error'] }],

      // React
      // <> can't take a key, so a list of them needs <Fragment key>
      'react/jsx-key': ['error', { checkFragmentShorthand: true }],
      // For placeholders, `Array.from({ length: 3 }, (_, index) => ...)` is allowed
      'react/no-array-index-key': 'error',
      'react/no-danger': 'error',
      // Fires on correct code: the shadcn data table's `useReactTable()` and `form.watch()`
      'react-hooks/incompatible-library': 'off',
      // Quotes and apostrophes in text render fine
      'react/no-unescaped-entities': 'off',
      // The selectors above replace these
      '@next/next/no-async-client-component': 'off',
      '@next/next/no-html-link-for-pages': 'off',
      '@next/next/no-img-element': 'off',

      // Two files that import each other can read a value before it exists
      'import/no-cycle': 'error',

      // TypeScript: casts and `!` hide the mistakes that `bun check` would report
      '@typescript-eslint/no-unsafe-type-assertion': 'error',
      '@typescript-eslint/no-non-null-assertion': 'error',
      // Old APIs from training data, like zod's `z.string().email()`
      '@typescript-eslint/no-deprecated': 'error',
      '@typescript-eslint/no-unused-vars': [
        'error',
        {
          args: 'all',
          argsIgnorePattern: '^_',
          caughtErrors: 'all',
          caughtErrorsIgnorePattern: '^_',
          destructuredArrayIgnorePattern: '^_',
          varsIgnorePattern: '^_',
          ignoreRestSiblings: true,
        },
      ],
      // A Server Action has to be async even with nothing to await
      '@typescript-eslint/require-await': 'off',
      '@typescript-eslint/switch-exhaustiveness-check': 'error',
      // Checks for cases the types rule out
      '@typescript-eslint/no-unnecessary-condition': [
        'error',
        { allowConstantLoopConditions: 'only-allowed-literals' },
      ],
      // `||` replaces a real 0 or false. Strings are left alone, since '' usually should fall back.
      '@typescript-eslint/prefer-nullish-coalescing': [
        'error',
        { ignorePrimitives: { string: true } },
      ],
      // An async `onClick` is fine
      '@typescript-eslint/no-misused-promises': [
        'error',
        { checksVoidReturn: { attributes: false } },
      ],
      // Without the `await`, the catch block never runs
      '@typescript-eslint/return-await': ['error', 'in-try-catch'],

      // Tailwind: classes that do nothing. `bun fmt` handles order and duplicates.
      'better-tailwindcss/no-unknown-classes': 'error',
      'better-tailwindcss/no-conflicting-classes': 'error',
      'better-tailwindcss/no-concatenated-classes': 'error',
      'better-tailwindcss/no-deprecated-classes': 'error',
      // Grays have theme tokens, and a fixed gray breaks dark mode
      'better-tailwindcss/no-restricted-classes': [
        'error',
        {
          restrict: [
            {
              pattern:
                '^(?:.*:)?(?:bg|text|border|ring|fill|stroke|divide|outline)-(?:slate|gray|zinc|neutral|stone)-\\d+.*$',
              message:
                'Use a theme token like `text-muted-foreground` or `bg-muted`, so dark mode works.',
            },
          ],
        },
      ],
    },
  },

  // The interactive part belongs in its own component, so the rest stays on the server
  {
    files: ['src/app/**/{page,layout}.tsx'],
    rules: {
      // A server page renders once per request, so `Date.now()` is fine here
      'react-hooks/purity': 'off',
      'no-restricted-syntax': [
        'error',
        ...banned,
        {
          selector: "Program > ExpressionStatement[directive='use client']",
          message:
            'Keep pages and layouts on the server. Move the part that needs the browser into its own component.',
        },
      ],
    },
  },

  // Rules that untouched shadcn components break. Fixing those would make `ui:diff` drift.
  // The last two files come with its code block.
  {
    files: [
      'src/components/ui/**',
      'src/hooks/use-highlighted-code.ts',
      'src/lib/highlighter.tsx',
    ],
    rules: {
      'no-restricted-syntax': [
        'error',
        ...banned.filter((mistake) => mistake !== emptyCatch),
      ],
      ...Object.fromEntries(
        [
          '@typescript-eslint/no-unnecessary-condition',
          '@typescript-eslint/no-unnecessary-type-assertion',
          '@typescript-eslint/no-unsafe-argument',
          '@typescript-eslint/no-unsafe-assignment',
          '@typescript-eslint/no-unsafe-member-access',
          '@typescript-eslint/no-unsafe-type-assertion',
          '@typescript-eslint/restrict-template-expressions',
          'better-tailwindcss/no-deprecated-classes',
          'better-tailwindcss/no-unknown-classes',
          'eqeqeq',
          'jsx-a11y/anchor-has-content',
          'jsx-a11y/click-events-have-key-events',
          'jsx-a11y/label-has-associated-control',
          'jsx-a11y/no-noninteractive-element-interactions',
          'jsx-a11y/no-noninteractive-tabindex',
          'react-hooks/set-state-in-effect',
          'react-you-might-not-need-an-effect/no-event-handler',
          'react-you-might-not-need-an-effect/no-pass-data-to-parent',
          'react/no-array-index-key',
          'react/no-danger',
        ].map((rule) => [rule, 'off']),
      ),
    },
  },

  // A wrong cast or `!` in a test fails that test
  {
    files: ['**/*.test.{ts,tsx}'],
    rules: {
      '@typescript-eslint/no-unsafe-type-assertion': 'off',
      '@typescript-eslint/no-non-null-assertion': 'off',
    },
  },
)
