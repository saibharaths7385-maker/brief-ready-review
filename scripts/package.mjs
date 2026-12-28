import fs from 'node:fs';
import path from 'node:path';
import archiver from 'archiver';

const root = process.cwd();
const outputPath = path.join(root, 'BriefReady-source.zip');
const textOutputPath = path.join(root, 'BriefReady-FINAL-Complete.txt');
const output = fs.createWriteStream(outputPath);
const archive = archiver('zip', { zlib: { level: 9 } });
output.on('close', () => console.log(`Created ${outputPath} (${archive.pointer()} bytes)`));
archive.on('error', error => { throw error; });
archive.pipe(output);
archive.glob('**/*', {
  cwd: root,
  dot: true,
  ignore: [
    'node_modules/**', 'dist/**', 'coverage/**', '.git/**',
    'playwright-report/**', 'test-results/**',
    '.env', '.env.*', '**/.env', '**/.env.*',
    '**/*.db', '**/*.sqlite', '**/*.sqlite3',
    'BriefReady-source.zip', 'BriefReady-*.zip', 'BriefReady-FINAL-Complete.txt'
  ]
});
await archive.finalize();

const excludedDirectories = new Set([
  '.git', 'node_modules', 'dist', 'coverage', 'playwright-report', 'test-results'
]);
const textExtensions = new Set([
  '.cjs', '.css', '.html', '.js', '.json', '.md', '.mjs', '.ts', '.tsx',
  '.txt', '.yaml', '.yml'
]);
const excludedFile = /^(?:\.env(?:\..*)?|BriefReady-FINAL-Complete\.txt|.*\.(?:db|sqlite|sqlite3))$/i;
const sourceFiles = [];

function collectTextFiles(directory) {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    if (entry.isDirectory() && excludedDirectories.has(entry.name)) continue;
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      collectTextFiles(fullPath);
    } else if (entry.isFile() && !excludedFile.test(entry.name)) {
      const extension = path.extname(entry.name).toLowerCase();
      if (textExtensions.has(extension) || ['.gitignore', '.editorconfig', 'LICENSE', 'README'].includes(entry.name)) {
        sourceFiles.push(fullPath);
      }
    }
  }
}

collectTextFiles(root);
sourceFiles.sort((a, b) => a.localeCompare(b));
const textBundle = sourceFiles.map(fullPath => {
  const relativePath = path.relative(root, fullPath).split(path.sep).join('/');
  return `\n===== FILE: ${relativePath} =====\n${fs.readFileSync(fullPath, 'utf8')}\n`;
}).join('');
fs.writeFileSync(textOutputPath, `BriefReady complete source text export\nFiles: ${sourceFiles.length}\n${textBundle}`, 'utf8');
console.log(`Created ${textOutputPath} (${sourceFiles.length} text files)`);
