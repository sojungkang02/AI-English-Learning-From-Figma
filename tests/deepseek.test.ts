import { afterEach, expect, it, vi } from "vitest";
import { createLocalStory, generateComic } from "../lib/generation";

const request = { difficulty: "B2", genre: "日常", style: "像素", idea: "海洋保护" };
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

function setup() {
  vi.stubEnv("LLM_PROVIDER","deepseek");
  vi.stubEnv("DEEPSEEK_API_KEY","test-only");
  vi.stubEnv("LLM_BASE_URL","https://unused.invalid");
  vi.stubEnv("LLM_MODEL","test-model");
  vi.stubEnv("IMAGE_PROVIDER","local");
  const fetch = vi.fn<typeof globalThis.fetch>();
  vi.stubGlobal("fetch",fetch);
  return fetch;
}

it.each(["IELTS","TOEFL"] as const)("generates %s with five simulated DeepSeek responses", async exam => {
  const fetch = setup();
  const input = {...request, exam};
  const {goals,title,characters,panels,knowledge,questions} = createLocalStory(input,1);
  for (const data of [{safe:true,reason:"",rewritten:""},{goals},{title,characters,panels},{knowledge},{questions}]) {
    fetch.mockResolvedValueOnce(Response.json({choices:[{message:{content:JSON.stringify(data)}}]}));
  }
  const comic = await generateComic(input);
  expect(fetch).toHaveBeenCalledTimes(5);
  for (const [url, options] of fetch.mock.calls) {
    expect(url).toBe("https://api.deepseek.com/chat/completions");
    expect(options?.headers).toMatchObject({Authorization:"Bearer test-only"});
    const body = JSON.parse(String(options?.body));
    expect(body).toMatchObject({model:"test-model",response_format:{type:"json_object"}});
    expect(JSON.parse(body.messages[1].content).input).toMatchObject({request:{exam},difficulty:{cefr:"B2"}});
  }
  expect(comic.mode).toBe("remote");
  expect(comic.imageMode).toBe("local");
  expect(comic.panels).toHaveLength(6);
  expect(comic.panels.every(p=>p.chinese && p.dialogue)).toBe(true);
  expect(comic.questions).toHaveLength(comic.knowledge.length*4);
});

it("keeps mock offline and rejects missing DeepSeek credentials before sending", async () => {
  const fetch = setup();
  vi.stubEnv("DEEPSEEK_API_KEY","");
  await expect(generateComic(request)).rejects.toThrow("DEEPSEEK_API_KEY");
  vi.stubEnv("LLM_PROVIDER","mock");
  expect((await generateComic(request)).mode).toBe("local");
  expect(fetch).not.toHaveBeenCalled();
});

it("does not retry rejected credentials or expose response details", async () => {
  const fetch = setup();
  fetch.mockResolvedValueOnce(new Response("private details",{status:401}));
  await expect(generateComic(request)).rejects.toThrow(/^模型服务失败 401$/);
  expect(fetch).toHaveBeenCalledTimes(1);
});
