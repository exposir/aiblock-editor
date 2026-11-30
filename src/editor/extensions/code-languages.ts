export const CODE_LANGUAGES = [
  'plaintext', 'typescript', 'javascript', 'java', 'kotlin', 'python', 'go', 'rust',
  'c', 'cpp', 'csharp', 'swift', 'php', 'ruby',
  'sql', 'json', 'yaml', 'xml', 'bash', 'css', 'scss', 'html', 'markdown',
  'diff', 'graphql', 'ini', 'lua', 'makefile',
  'mermaid', 'math',
] as const

export type CodeLanguage = (typeof CODE_LANGUAGES)[number]

export const codeLanguageLabels: Record<CodeLanguage, string> = {
  plaintext: '纯文本',
  typescript: 'TypeScript', javascript: 'JavaScript', java: 'Java', kotlin: 'Kotlin',
  python: 'Python', go: 'Go', rust: 'Rust', c: 'C', cpp: 'C++', csharp: 'C#',
  swift: 'Swift', php: 'PHP', ruby: 'Ruby',
  sql: 'SQL', json: 'JSON', yaml: 'YAML', xml: 'XML', bash: 'Bash',
  css: 'CSS', scss: 'SCSS', html: 'HTML', markdown: 'Markdown',
  diff: 'Diff', graphql: 'GraphQL', ini: 'INI / TOML', lua: 'Lua', makefile: 'Makefile',
  mermaid: 'Mermaid', math: 'LaTeX',
}

const aliases: Record<string, CodeLanguage> = {
  text: 'plaintext', plain: 'plaintext', txt: 'plaintext',
  ts: 'typescript', tsx: 'typescript', js: 'javascript', jsx: 'javascript',
  kt: 'kotlin', py: 'python', rs: 'rust',
  'c++': 'cpp', cc: 'cpp', cxx: 'cpp', hpp: 'cpp',
  cs: 'csharp', 'c#': 'csharp', rb: 'ruby',
  yml: 'yaml', sh: 'bash', shell: 'bash', zsh: 'bash',
  md: 'markdown', patch: 'diff', gql: 'graphql', toml: 'ini', conf: 'ini', mk: 'makefile',
  mmd: 'mermaid', latex: 'math', tex: 'math',
}

export function codeLanguage(value: unknown): CodeLanguage {
  if (typeof value !== 'string') return 'plaintext'
  const name = value.trim().toLowerCase()
  return CODE_LANGUAGES.find(language => language === name) ??
    (Object.hasOwn(aliases, name) ? aliases[name]! : 'plaintext')
}

export type PreviewLanguage = 'mermaid' | 'math'
export type CodeViewMode = 'preview' | 'split' | 'code'

export function isPreviewLanguage(language: unknown): language is PreviewLanguage {
  return language === 'mermaid' || language === 'math'
}

export function viewModeFor(language: unknown, value: unknown): CodeViewMode {
  if (!isPreviewLanguage(language)) return 'code'
  return value === 'split' || value === 'code' ? value : 'preview'
}
