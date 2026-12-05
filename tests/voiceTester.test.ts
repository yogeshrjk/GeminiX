import assert from "node:assert/strict";
import test from "node:test";
import { VoiceTester } from "../src/voiceTester.ts";

void test("VoiceTester can be instantiated and managed", () => {
  const tester = new VoiceTester();
  assert.equal(tester.isTesting(), false);
  assert.equal(tester.getCurrentVoice(), undefined);
  tester.stop();
  assert.equal(tester.isTesting(), false);
});

void test("VoiceTester cache stores and returns voice chunks", () => {
  const tester = new VoiceTester();
  tester.setCache("Puck", ["base64chunk1", "base64chunk2"]);
  assert.deepEqual(tester.getCache("Puck"), ["base64chunk1", "base64chunk2"]);
  assert.equal(tester.getCache("Kore"), undefined);

  tester.clearCache();
  assert.equal(tester.getCache("Puck"), undefined);
});

void test("VoiceTester test method serves cached chunks synchronously", () => {
  const tester = new VoiceTester();
  tester.setCache("Zephyr", ["chunkA", "chunkB"]);

  const chunks: string[] = [];
  let completed = false;

  tester.test("Zephyr", "dummy-api-key", {
    onAudioChunk: (voice, chunk) => {
      assert.equal(voice, "Zephyr");
      chunks.push(chunk);
    },
    onComplete: (voice) => {
      assert.equal(voice, "Zephyr");
      completed = true;
    },
    onError: () => {
      assert.fail("Should not trigger error when cached");
    }
  });

  assert.deepEqual(chunks, ["chunkA", "chunkB"]);
  assert.equal(completed, true);
  assert.equal(tester.isTesting(), false);
});
