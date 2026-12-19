import fs from 'node:fs';
import path from 'node:path';
import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';

const root = process.cwd();
const vocab = JSON.parse(
  fs.readFileSync(path.join(root, 'data', 'samples', 'vocab_sample.json'), 'utf8')
);
const grammar = JSON.parse(
  fs.readFileSync(path.join(root, 'data', 'samples', 'grammar_sample.json'), 'utf8')
);
const expressions = JSON.parse(
  fs.readFileSync(path.join(root, 'data', 'samples', 'expressions_sample.json'), 'utf8')
);

const jobs = [];

for (const item of vocab) {
  jobs.push({
    text: item.word,
    outPath: path.join(root, 'public', 'audio', 'vocab', `${item.id}.mp3`)
  });
  jobs.push({
    text: item.example_en,
    outPath: path.join(root, 'public', 'audio', 'vocab', `${item.id}_ex.mp3`)
  });
}

for (const item of grammar) {
  jobs.push({
    text: item.right_example,
    outPath: path.join(root, 'public', 'audio', 'grammar', `${item.id}.mp3`)
  });
}

for (const item of expressions) {
  jobs.push({
    text: item.dialogue_a_en,
    outPath: path.join(root, 'public', 'audio', 'expressions', `${item.id}.mp3`)
  });
}

async function synthesizeToFile(text, outPath) {
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  const tts = new MsEdgeTTS();
  await tts.setMetadata(
    'en-US-AriaNeural',
    OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3
  );
  const res = tts.toStream(text);
  const audioStream = res?.audioStream ?? res;

  await new Promise((resolve, reject) => {
    const chunks = [];
    audioStream.on('data', (chunk) => chunks.push(chunk));
    audioStream.on('error', reject);
    audioStream.on('end', () => {
      const buf = Buffer.concat(chunks);
      if (buf.length === 0) {
        reject(new Error(`Empty audio buffer for: ${text}`));
        return;
      }
      fs.writeFileSync(outPath, buf);
      resolve();
    });
  });

  try {
    tts.close();
  } catch {
    // ignore close errors
  }
}

async function processJob(job) {
  if (fs.existsSync(job.outPath) && fs.statSync(job.outPath).size > 0) {
    return 'skipped';
  }

  let lastErr;
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      await synthesizeToFile(job.text, job.outPath);
      return 'created';
    } catch (err) {
      lastErr = err;
      await new Promise((r) => setTimeout(r, 400 * attempt));
    }
  }
  throw lastErr;
}

async function main() {
  const concurrency = 4;
  let index = 0;
  let created = 0;
  let skipped = 0;

  async function worker() {
    while (index < jobs.length) {
      const current = jobs[index];
      index += 1;
      const status = await processJob(current);
      if (status === 'created') created += 1;
      else skipped += 1;
      if ((created + skipped) % 25 === 0 || created + skipped === jobs.length) {
        console.log(`Progress: ${created + skipped}/${jobs.length} (created=${created}, skipped=${skipped})`);
      }
    }
  }

  await Promise.all(Array.from({ length: concurrency }, () => worker()));
  console.log(`Done! Total=${jobs.length}, created=${created}, skipped=${skipped}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
