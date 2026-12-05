// Rebuilds the logo and site icon from the text parts in assets/ before each build.
import { createHash } from 'crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'fs';

const files = {
  'public/sign.avif': ['sign.1', 'sign.2', 'sign.3', 'sign.4', 'sign.5'],
  'app/icon.png': ['icon.1'],
};
const sums = {
  'sign.1': '4e19c51a803f9828f9f7970391a09698cd8f2e14',
  'sign.2': '25daa6c526b8725ec0c466b3c82c226f48eae999',
  'sign.3': 'c4e391cdc685bd2795b0af9c8e6e1a14f7dbf027',
  'sign.4': '2e3e7828012e8e562e6735061f003e92e4f5dbd1',
  'sign.5': 'caf457bba09d77f9086ba445a53736211ebd9b1e',
  'icon.1': 'a93783ab7b5bf4f66ff1422a8ac2ea0ac3a4e4a8',
};

mkdirSync('public', { recursive: true });
for (const [out, parts] of Object.entries(files)) {
  const text = parts.map((part) => {
    const chunk = readFileSync('assets/' + part + '.txt', 'utf8').trim();
    const sum = createHash('sha1').update(chunk).digest('hex');
    if (sum !== sums[part]) throw new Error('assets/' + part + '.txt is damaged: checksum ' + sum + ', expected ' + sums[part]);
    return chunk;
  });
  writeFileSync(out, Buffer.from(text.join(''), 'base64'));
  console.log('wrote ' + out);
}
