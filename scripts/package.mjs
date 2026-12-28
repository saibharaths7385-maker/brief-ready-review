import fs from 'node:fs';
import path from 'node:path';
import archiver from 'archiver';

const root = process.cwd();
const outputPath = path.join(root, 'BriefReady-source.zip');
const output = fs.createWriteStream(outputPath);
const archive = archiver('zip', { zlib: { level: 9 } });
output.on('close', () => console.log(`Created ${outputPath} (${archive.pointer()} bytes)`));
archive.on('error', error => { throw error; });
archive.pipe(output);
archive.glob('**/*', {
  cwd: root,
  dot: true,
  ignore: ['node_modules/**', 'dist/**', '.git/**', 'BriefReady-source.zip', 'playwright-report/**', 'test-results/**']
});
await archive.finalize();
