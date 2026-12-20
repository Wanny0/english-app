import fs from 'node:fs';
import path from 'node:path';
import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';

const root = process.cwd();
const forceOverwrite = process.argv.includes('--upgrade-voices');
const onlyExpressions = process.argv.includes('--only-expressions');
const onlyExpressionsAndOpic = process.argv.includes('--only-expressions-and-opic');
const onlyOpic = process.argv.includes('--only-opic');

const VOICE_FEMALE = 'en-US-AvaMultilingualNeural';
const VOICE_MALE = 'en-US-AndrewMultilingualNeural';

const vocab = JSON.parse(
  fs.readFileSync(path.join(root, 'data', 'samples', 'vocab_sample.json'), 'utf8')
);
const grammar = JSON.parse(
  fs.readFileSync(path.join(root, 'data', 'samples', 'grammar_sample.json'), 'utf8')
);
const expressions = JSON.parse(
  fs.readFileSync(path.join(root, 'data', 'samples', 'expressions_sample.json'), 'utf8')
);

const dialoguesPath = path.join(root, 'data', 'samples', 'dialogues_sample.json');
const dialogues = fs.existsSync(dialoguesPath)
  ? JSON.parse(fs.readFileSync(dialoguesPath, 'utf8'))
  : [];

const opicSpeakingPath = path.join(root, 'data', 'samples', 'opic_speaking_sample.json');
const opicSpeaking = fs.existsSync(opicSpeakingPath)
  ? JSON.parse(fs.readFileSync(opicSpeakingPath, 'utf8'))
  : [];

const opicExamHistoryPath = path.join(root, 'data', 'samples', 'opic_exam_history_sample.json');
const opicExamHistory = fs.existsSync(opicExamHistoryPath)
  ? JSON.parse(fs.readFileSync(opicExamHistoryPath, 'utf8'))
  : [];

const jobs = [];

if (!onlyExpressions && !onlyExpressionsAndOpic && !onlyOpic) {
  for (const item of vocab) {
    jobs.push({
      text: item.word,
      voice: VOICE_FEMALE,
      format: OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3,
      outPath: path.join(root, 'public', 'audio', 'vocab', `${item.id}.mp3`)
    });
    jobs.push({
      text: item.example_en,
      voice: VOICE_FEMALE,
      format: OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3,
      outPath: path.join(root, 'public', 'audio', 'vocab', `${item.id}_ex.mp3`)
    });
  }

  for (const item of grammar) {
    jobs.push({
      text: item.right_example,
      voice: VOICE_FEMALE,
      format: OUTPUT_FORMAT.AUDIO_24KHZ_96KBITRATE_MONO_MP3,
      outPath: path.join(root, 'public', 'audio', 'grammar', `${item.id}.mp3`)
    });
  }
}

if (!onlyOpic) {
  for (const item of expressions) {
    const patternClean = String(item.pattern_en || '')
    .replace(/\.{3}/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (patternClean) {
    jobs.push({
      text: patternClean,
      voice: VOICE_FEMALE,
      format: OUTPUT_FORMAT.AUDIO_24KHZ_96KBITRATE_MONO_MP3,
      outPath: path.join(root, 'public', 'audio', 'expressions', `${item.id}_p.mp3`)
    });
  }
  if (item.dialogue_q) {
    jobs.push({
      text: item.dialogue_q,
      voice: VOICE_MALE,
      format: OUTPUT_FORMAT.AUDIO_24KHZ_96KBITRATE_MONO_MP3,
      outPath: path.join(root, 'public', 'audio', 'expressions', `${item.id}_q.mp3`)
    });
  }
    jobs.push({
      text: item.dialogue_a_en,
      voice: VOICE_FEMALE,
      format: OUTPUT_FORMAT.AUDIO_24KHZ_96KBITRATE_MONO_MP3,
      outPath: path.join(root, 'public', 'audio', 'expressions', `${item.id}.mp3`)
    });
  }
}

if (!onlyExpressions && !onlyExpressionsAndOpic && !onlyOpic) {
  for (const dlg of dialogues) {
    dlg.turns.forEach((turn, idx) => {
      jobs.push({
        text: turn.en,
        voice: turn.speaker === 'A' ? VOICE_MALE : VOICE_FEMALE,
        format: OUTPUT_FORMAT.AUDIO_24KHZ_96KBITRATE_MONO_MP3,
        outPath: path.join(root, 'public', 'audio', 'dialogues', `${dlg.id}_${idx}.mp3`)
      });
    });
  }
}

if (!onlyExpressions) {
  for (const item of opicSpeaking) {
    jobs.push({
      text: item.question_en,
      voice: VOICE_MALE,
      format: OUTPUT_FORMAT.AUDIO_24KHZ_96KBITRATE_MONO_MP3,
      outPath: path.join(root, 'public', 'audio', 'opic', `${item.id}_q.mp3`)
    });
    jobs.push({
      text: item.model_answer_en,
      voice: VOICE_FEMALE,
      format: OUTPUT_FORMAT.AUDIO_24KHZ_96KBITRATE_MONO_MP3,
      outPath: path.join(root, 'public', 'audio', 'opic', `${item.id}_a.mp3`)
    });
  }

  for (const exam of opicExamHistory) {
    for (const q of exam.questions || []) {
      jobs.push({
        text: q.question_en,
        voice: VOICE_MALE,
        format: OUTPUT_FORMAT.AUDIO_24KHZ_96KBITRATE_MONO_MP3,
        outPath: path.join(root, 'public', 'audio', 'opic', `${q.id}_q.mp3`)
      });
      jobs.push({
        text: q.model_answer_en,
        voice: VOICE_FEMALE,
        format: OUTPUT_FORMAT.AUDIO_24KHZ_96KBITRATE_MONO_MP3,
        outPath: path.join(root, 'public', 'audio', 'opic', `${q.id}_a.mp3`)
      });
    }
  }
}

function sanitizeTtsText(text) {
  return String(text)
    .replace(/24\/7/g, 'twenty-four seven')
    .replace(/\.{3}/g, ' ')
    .replace(/[—–]/g, ', ')
    .replace(/&/g, ' and ')
    .replace(/[<>]/g, '')
    .replace(/,\s*,+/g, ',')
    .replace(/\s+/g, ' ')
    .trim();
}

async function synthesizeToFile(job) {
  fs.mkdirSync(path.dirname(job.outPath), { recursive: true });
  const tts = new MsEdgeTTS();
  try {
    await tts.setMetadata(job.voice, job.format);
    const res = tts.toStream(sanitizeTtsText(job.text));
    const audioStream = res?.audioStream ?? res;

    await new Promise((resolve, reject) => {
      const chunks = [];
      let settled = false;
      const fail = (err) => {
        if (settled) return;
        settled = true;
        reject(err);
      };
      audioStream.on('data', (chunk) => chunks.push(chunk));
      audioStream.on('error', fail);
      audioStream.on('close', () => {
        if (!settled) fail(new Error(`Stream closed prematurely for: ${job.text}`));
      });
      audioStream.on('end', () => {
        if (settled) return;
        settled = true;
        try {
          const buf = Buffer.concat(chunks);
          if (buf.length === 0) {
            reject(new Error(`Empty audio buffer for: ${job.text}`));
            return;
          }
          fs.writeFileSync(job.outPath, buf);
          resolve();
        } catch (err) {
          reject(err);
        }
      });
    });
  } finally {
    try {
      tts.close();
    } catch {
      // ignore close errors
    }
  }
}

async function processJob(job) {
  if (!forceOverwrite && fs.existsSync(job.outPath) && fs.statSync(job.outPath).size > 0) {
    return 'skipped';
  }

  let lastErr;
  for (let attempt = 1; attempt <= 6; attempt += 1) {
    try {
      await synthesizeToFile(job);
      await new Promise((r) => setTimeout(r, 500));
      return 'created';
    } catch (err) {
      lastErr = err;
      await new Promise((r) => setTimeout(r, 1000 * attempt));
    }
  }
  throw new Error(`Failed [${job.outPath}] text="${sanitizeTtsText(job.text)}": ${lastErr?.message || lastErr}`);
}

async function main() {
  const concurrency = 1;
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
      if ((created + skipped) % 50 === 0 || created + skipped === jobs.length) {
        console.log(
          `Progress: ${created + skipped}/${jobs.length} (created=${created}, skipped=${skipped})`
        );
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
