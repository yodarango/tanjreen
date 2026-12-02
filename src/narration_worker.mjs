// API-only worker. Reuse the normal TTS and final concatenation steps unchanged.
import { copySourceText } from "./utils/prepare_text.mjs";
import { processTextToSpeech } from "./5.process_tts.mjs";
import { concatenateAudioFiles } from "./6.concatenate_audio.mjs";
import { disconnectWorker } from "./utils/retry_step.mjs";
import { cleanCompleteText } from "./3.sanitize_text.mjs";
import { translate } from "./4.translate.mjs";
import fs from "node:fs/promises";
import path from "node:path";

try {
  const language = process.env.NARRATION_LANGUAGE || null;
  if (process.env.NARRATION_SANITIZE === "1") {
    console.log(JSON.stringify({ type: "NARRATION_PHASE", phase: "sanitizing" }));
    await cleanCompleteText("Narration");
    // The existing translator reads complete.txt. Translate sanitized text when both are selected.
    if (language) await fs.copyFile(
      path.join(process.env.DONE_DIR, "Narration", "Narration.txt"),
      path.join(process.env.WORKING_DIR, "text", "complete.txt"),
    );
  } else {
    await copySourceText("Narration");
  }
  if (language) {
    console.log(JSON.stringify({ type: "NARRATION_PHASE", phase: "translating" }));
    await translate("Narration", language);
  }
  console.log(JSON.stringify({ type: "NARRATION_PHASE", phase: "speech" }));
  await processTextToSpeech(process.env.NARRATION_VOICE || "echo", "Narration", language);
  console.log(JSON.stringify({ type: "NARRATION_CONCATENATING" }));
  await concatenateAudioFiles("Narration", language);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  disconnectWorker();
}