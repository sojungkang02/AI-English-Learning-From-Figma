import sharp from "sharp";
import { parateraImage } from "../lib/paratera";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { generateComic, createLocalStory } from "../lib/generation";
import { parateraChat } from "../lib/paratera";

const input = {
  difficulty: "B2",
  genre: "日常",
  style: "像素",
  idea: "海洋保护",
};
const request = () => parateraChat("script", []);
let db: DatabaseSync;
const ai = vi.fn<() => Promise<Response>>();
function reply(
  value: unknown,
  usage: unknown = { prompt_tokens: 100, completion_tokens: 50 },
) {
  return Response.json({
    usage,
    choices: [{ message: { content: JSON.stringify(value) } }],
  });
}
function calls() {
  return db.prepare("SELECT * FROM paratera_calls ORDER BY rowid").all();
}
beforeEach(() => {
  db = new DatabaseSync(":memory:");
  db.exec(readFileSync("docs/paratera-budget.sql", "utf8"));
  vi.stubEnv("LLM_PROVIDER", "paratera");
  vi.stubEnv("PARATERA_API_KEY", "school-test");
  vi.stubEnv("AI_LEDGER_URL", "https://demo.turso.io");
  vi.stubEnv("AI_LEDGER_TOKEN", "ledger-test");
  ai.mockReset().mockImplementation(async () => reply({}));
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, opts: RequestInit) => {
      if (typeof url === "string" && url.startsWith("https://llmapi.paratera.com/v1/p003/")) return ai();
      if (url === "https://llmapi.paratera.com/v1/images/generations") return ai();
      if (url === "https://llmapi.paratera.com/v1/chat/completions")
        return ai();
      const { sql, args } = JSON.parse(String(opts.body)).requests[0].stmt;
      const result = db
        .prepare(sql)
        .all(
          ...args.map((a: { type: string; value: string }) =>
            a.type === "integer" ? Number(a.value) : (a.value ?? null),
          ),
        );
      const rows = result.map((row) => [{ type: "text", value: row.id ?? row.task }]);
      return Response.json({ results: [{ response: { result: { rows } } }] });
    }),
  );
});
afterEach(() => {
  db.close();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

it.each(["IELTS", "TOEFL"] as const)(
  "reserves and settles all %s stages, including repair",
  async (exam) => {
    const { goals, title, characters, panels, knowledge, questions } =
      createLocalStory(input, 1);
    for (const result of [
      {},
      { safe: true, reason: "", rewritten: "" },
      { goals },
      { title, characters, panels },
      { knowledge },
      { questions },
    ])
      ai.mockResolvedValueOnce(reply(result));
    const comic = await generateComic({ ...input, exam });
    expect(comic.mode).toBe("remote");
    expect(comic.imageMode).toBe("local");
    expect(comic.panels).toHaveLength(6);
    expect(comic.questions.length).toBe(4 * comic.knowledge.length);
    expect(calls().map((c) => c.stage)).toEqual([
      "moderation",
      "moderation",
      "goals",
      "script",
      "knowledge",
      "quiz",
    ]);
    for (const c of calls())
      expect(c).toMatchObject({
        input_tokens: 100,
        output_tokens: 50,
        held_micro_cny: 600,
        status: "reported",
      });
    for (const [url, opts] of vi.mocked(fetch).mock.calls) {
      const ledger = url === "https://demo.turso.io/v2/pipeline";
      expect(opts?.redirect).toBe("error");
      expect(opts?.headers).toMatchObject({
        Authorization: ledger ? "Bearer ledger-test" : "Bearer school-test",
      });
      if (ledger) expect(String(opts?.body)).not.toContain(input.idea);
      else
        expect(JSON.parse(String(opts?.body))).toMatchObject({
          model: "DeepSeek-V4.1-Flash",
          stream: false,
          max_tokens: 8192,
          response_format: { type: "json_object" },
        });
    }
  },
);
it("admits only one concurrent reservation and falls back locally at the cap", async () => {
  db.exec(
    "INSERT INTO paratera_calls(id,model,stage,held_micro_cny) VALUES('prior','m','s',299900000)",
  );
  ai.mockImplementation(async () => reply({}, null));
  const results = await Promise.allSettled([request(), request()]);
  expect(results.filter((x) => x.status === "fulfilled")).toHaveLength(1);
  expect(calls()[1]).toMatchObject({ status: "unknown", input_tokens: null });
  expect(Number(calls()[1].held_micro_cny)).toBeGreaterThan(65536);
  expect((await generateComic(input)).mode).toBe("local");
  expect(ai).toHaveBeenCalledTimes(1);
});
it("fails closed without a ledger or after a lost settlement", async () => {
  db.exec("DROP TABLE paratera_calls");
  expect((await generateComic(input)).mode).toBe("local");
  expect(ai).not.toHaveBeenCalled();
  db.exec(readFileSync("docs/paratera-budget.sql", "utf8"));
  db.exec(
    "CREATE TRIGGER lost BEFORE UPDATE ON paratera_calls BEGIN SELECT RAISE(ABORT,'offline'); END",
  );
  expect((await generateComic(input)).mode).toBe("local");
  expect(calls()[0].status).toBe("reserved");
  expect(ai).toHaveBeenCalledTimes(1);
});
it("retains unknown charges and never repeats a failed request or forwards private errors", async () => {
  ai.mockRejectedValueOnce(new Error("private")).mockResolvedValueOnce(
    new Response("private", { status: 401 }),
  );
  await expect(generateComic(input)).rejects.toThrow(
    /^Paratera 请求失败 网络超时$/,
  );
  await expect(generateComic(input)).rejects.toThrow(/^Paratera 请求失败 401 UNKNOWN$/);
  expect(ai).toHaveBeenCalledTimes(2);
  for (const c of calls()) expect(c.held_micro_cny).toBeGreaterThan(65536);
});
it("cannot bypass the budget using the old remote configuration", async () => {
  vi.stubEnv("LLM_PROVIDER", "remote");
  vi.stubEnv("LLM_BASE_URL", "https://llmapi.paratera.com/v1");
  vi.stubEnv("LLM_API_KEY", "test");
  await expect(generateComic(input)).rejects.toThrow("paratera");
  expect(fetch).not.toHaveBeenCalled();
});

it("allows exactly the remaining estimate and blocks the next attempt", async () => {
  ai.mockImplementation(async () => reply({}, null));
  await request();
  const hold = Number(calls()[0].held_micro_cny);
  db.prepare("UPDATE paratera_calls SET held_micro_cny=?").run(
    300_000_000 - hold,
  );
  await request();
  expect(calls().reduce((n, r) => n + Number(r.held_micro_cny), 0)).toBe(
    300_000_000,
  );
  await expect(request()).rejects.toThrow("预算不足");
  expect(ai).toHaveBeenCalledTimes(2);
});

it("does not need any school credentials for mock mode", async () => {
  vi.stubEnv("PARATERA_API_KEY", "");
  vi.stubEnv("AI_LEDGER_TOKEN", "");
  vi.stubEnv("LLM_PROVIDER", "mock");
  expect((await generateComic(input)).mode).toBe("local");
  expect(fetch).not.toHaveBeenCalled();
});

it.each([
  ["key_model_access_denied", "MODEL_ACCESS"],
  ["IP address not allowed", "IP_ACCESS"],
  ["invalid_api_key", "KEY_INVALID"],
  ["Missing Authorization", "KEY_MISSING"],
  ["unauthorized", "UNKNOWN"],
])("classifies 401 %s without disclosing the response", async (type, label) => {
  ai.mockResolvedValueOnce(Response.json(
    { error: { type, message: "private school-test" } },
    { status: 401 },
  ));
  await expect(generateComic(input)).rejects.toMatchObject({
    message: "Paratera 请求失败 401 " + label,
  });
  expect(ai).toHaveBeenCalledTimes(1);
  expect(calls()[0]).toMatchObject({ status: "failed", http_status: 401 });
});

it.each([true, false])("aligns dialogue before quiz, missing word = %s", async missing => {
  const { goals, title, characters, panels, knowledge, questions } = createLocalStory(input, 1);
  panels.forEach(p => { p.targets = ["stale"]; });
  if (missing) {
    knowledge[0].word = "art";
    panels.forEach(p => { p.dialogue = "earth"; });
  }
  for (const value of [{ safe: true, reason: "", rewritten: "" }, { goals },
    { title, characters, panels }, { knowledge }, { questions }])
    ai.mockResolvedValueOnce(reply(value));
  if (missing) {
    await expect(generateComic(input)).rejects.toThrow("缺少完整的目标词");
    expect(ai).toHaveBeenCalledTimes(4);
  } else {
    const comic = await generateComic(input);
    for (const k of comic.knowledge)
      expect(comic.panels.some(p => p.targets.includes(k.id) && p.dialogue === k.context)).toBe(true);
    expect(ai).toHaveBeenCalledTimes(5);
  }
});

it.each(["base64", "url", "blocked"])("generates scoped pixel artwork: %s", async mode => {
  vi.stubEnv("IMAGE_PROVIDER", "paratera");
  const { goals, title, characters, panels, knowledge, questions } = createLocalStory(input, 1);
  for (const value of [{ safe: true, reason: "", rewritten: "" }, { goals },
    { title, characters, panels }, { knowledge }, { questions }])
    ai.mockResolvedValueOnce(reply(value));
  const bytes = await sharp({create:{width:64,height:64,channels:3,background:"orange"}}).jpeg().toBuffer();
  const url = mode === "blocked" ? "https://localhost/secret" : "https://cdn.bigmodel.cn/test";
  const original = fetch;
  const download = vi.fn(async (_url: URL, opts?: RequestInit) => {
    expect(opts?.headers).toBeUndefined();
    expect(opts?.redirect).toBe("manual");
    return new Response(new Uint8Array(bytes));
  });
  vi.stubGlobal("fetch", (address: string | URL, opts?: RequestInit) =>
    address instanceof URL ? download(address, opts) : original(address, opts));
  ai.mockImplementation(async () => Response.json({data:[
    mode === "base64" ? {b64_json: bytes.toString("base64")} : {url}
  ]}));
  const comic = await generateComic(input);
  const count = mode === "blocked" ? 1 : 6;
  expect(download).toHaveBeenCalledTimes(mode === "url" ? 6 : 0);
  expect(calls().filter(c=>c.stage==="image")).toHaveLength(count);
  expect(ai).toHaveBeenCalledTimes(5+count);
  expect(comic.imageMode).toBe(mode==="blocked"?"local":"remote");
  for (const [address, opts] of vi.mocked(original).mock.calls) {
    if (!String(address).endsWith("/images/generations")) continue;
    expect(JSON.parse(String(opts?.body))).toEqual({
      model:"GLM-CogView3-Flash",prompt:expect.stringContaining("16-bit pixel art"),
    });
  }
  if (mode !== "blocked") for (const p of comic.panels) {
    expect(p.artMode).toBe("remote");
    const meta = await sharp(Buffer.from(p.image!.split(",")[1],"base64")).metadata();
    expect(meta).toMatchObject({width:512,height:288,format:"png"});
  }
});

it("blocks images before exceeding the shared ledger", async () => {
  db.exec("INSERT INTO paratera_calls(id,model,stage,held_micro_cny) VALUES('prior','text','quiz',299800001)");
  await expect(parateraImage("test")).rejects.toThrow("预算不足");
  expect(ai).not.toHaveBeenCalled();
});

it("uses six separate coastal illustrations on failure without retrying or claiming AI success", async () => {
  vi.stubEnv("IMAGE_PROVIDER","paratera");
  const story = {...input,idea:"海洋污染",cast:{
    pet:{name:"慢慢",species:"capybara",equipped:[]},additional:[],
  }};
  const { goals, title, panels, knowledge, questions } = createLocalStory(story,1);
  for(const panel of panels) panel.scene = "慢慢 " + panel.scene;
  for(const value of [{safe:true,reason:"",rewritten:""},{goals},
    {title,characters:["慢慢","Maya"],panels},{knowledge},{questions}])
    ai.mockResolvedValueOnce(reply(value));
  ai.mockResolvedValueOnce(new Response("private",{status:503}));
  const comic = await generateComic(story);
  expect(comic.imageFallbacks).toBe(6);
  expect(comic.panels.map(p=>p.artMode)).toEqual([0,1,2,3,4,5].map(i=>"coast-"+i));
  expect(ai).toHaveBeenCalledTimes(6);
});

it("checks one image per ledger, safely categorizes HTTP 400 and never retries", async () => {
  const { POST, GET } = await import("../app/api/image-check/route");
  vi.stubEnv("IMAGE_PROVIDER","paratera");
  vi.stubEnv("PARATERA_IMAGE_CHECK","0");
  expect(GET().status).toBe(404);
  vi.stubEnv("PARATERA_IMAGE_CHECK","1");
  expect(GET().status).toBe(200);
  const address = "https://example.org/api/image-check";
  expect((await POST(new Request(address))).status).toBe(403);
  const run = () => POST(new Request(address,{method:"POST",headers:{host:"example.org",origin:"https://example.org"}}));
  ai.mockResolvedValueOnce(Response.json({error:{message:"prompt too long private school-test"}},{status:400}));
  const result = await (await run()).text();
  expect(result).toContain("HTTP 400 LENGTH");
  expect(result).not.toContain("private");
  expect((await run()).status).toBe(409);
  expect(ai).toHaveBeenCalledTimes(1);
  expect(calls()[0]).toMatchObject({stage:"image_check",status:"failed",http_status:400});
});

it("polls WanX without duplicate submissions or a second budget hold", async () => {
  vi.stubEnv("PARATERA_IMAGE_MODEL","WanX2.1-T2I-Turbo");
  ai.mockResolvedValueOnce(Response.json({output:{task_id:"id-123"}}))
    .mockResolvedValueOnce(Response.json({output:{task_status:"RUNNING"}}))
    .mockResolvedValueOnce(Response.json({output:{task_status:"SUCCEEDED",results:[{url:"https://dashscope-result-bj.oss-cn-beijing.aliyuncs.com/test.png"}]}}));
  vi.useFakeTimers();
  try {
    const result = parateraImage("像素画");
    await vi.advanceTimersByTimeAsync(6100);
    expect((await result).url).toContain("dashscope-result-bj");
    const requests = vi.mocked(fetch).mock.calls.filter(([url])=>String(url).includes("/p003/"));
    expect(requests.map(([,o])=>o?.method)).toEqual(["POST","GET","GET"]);
    expect(requests[0][0]).toBe("https://llmapi.paratera.com/v1/p003/text2image");
    expect(JSON.parse(String(requests[0][1]?.body))).toEqual({
      model:"WanX2.1-T2I-Turbo",input:{prompt:"像素画"},parameters:{size:"1024*1024",n:1},
    });
    expect(requests[2][0]).toBe("https://llmapi.paratera.com/v1/p003/tasks/id-123");
    expect(calls()).toHaveLength(1);
    expect(calls()[0]).toMatchObject({model:"WanX2.1-T2I-Turbo",held_micro_cny:200000});
  } finally { vi.useRealTimers(); }
});

it("rejects unsafe WanX task paths and separates the GLM and WanX test slots", async () => {
  const {checkImageOnce}=await import("../lib/paratera");
  ai.mockResolvedValueOnce(Response.json({error:{message:"invalid model"}},{status:400}));
  await expect(checkImageOnce()).rejects.toThrow("MODEL");
  vi.stubEnv("PARATERA_IMAGE_MODEL","WanX2.1-T2I-Turbo");
  ai.mockResolvedValueOnce(Response.json({task_id:"../private"}));
  await expect(checkImageOnce()).rejects.toThrow("WANX_TASK_ID");
  await expect(checkImageOnce()).rejects.toThrow();
  expect(ai).toHaveBeenCalledTimes(2);
});

it("fetches an existing WanX task without issuing another creation or reservation", async () => {
  const {checkImageOnce} = await import("../lib/paratera");
  vi.stubEnv("PARATERA_IMAGE_MODEL","WanX2.1-T2I-Turbo");
  vi.stubEnv("PARATERA_IMAGE_TASK_ID","saved-id");
  ai.mockResolvedValueOnce(Response.json({output:{task_status:"SUCCEEDED",results:[{image_url:{url:"https://cdn.paratera.com/a"}}]}}));
  vi.useFakeTimers();
  try {
    const result = checkImageOnce();
    await vi.advanceTimersByTimeAsync(3100);
    expect((await result).url).toBe("https://cdn.paratera.com/a");
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(fetch).toHaveBeenCalledWith("https://llmapi.paratera.com/v1/p003/tasks/saved-id",expect.objectContaining({method:"GET"}));
    expect(calls()).toHaveLength(0);
  } finally {vi.useRealTimers();}
});

it("checks download redirects, upgrades OSS and separates decoding failures", async () => {
  const {renderPixelImage} = await import("../lib/paratera-image");
  const get = vi.fn().mockResolvedValueOnce(Response.redirect("https://localhost/private"))
    .mockResolvedValueOnce(new Response("expired",{status:403}));
  vi.stubGlobal("fetch",get);
  const image={url:"http://dashscope-result.oss-cn-beijing.aliyuncs.com/p?signature=private"};
  await expect(renderPixelImage(image)).rejects.toThrow("IMAGE_HOST_BLOCKED");
  expect(get).toHaveBeenCalledTimes(1);
  expect(get.mock.calls[0][0].protocol).toBe("https:");
  expect(get.mock.calls[0][1].headers).toBeUndefined();
  await expect(renderPixelImage(image)).rejects.toThrow("IMAGE_HTTP_403");
  await expect(renderPixelImage({b64_json:"YWJj"})).rejects.toThrow("IMAGE_DECODE");
});

it("accepts regional public OSS, but refuses lookalikes without revealing signed URLs", async () => {
  const {renderPixelImage} = await import("../lib/paratera-image");
  const get = vi.fn().mockResolvedValue(new Response("expired",{status:403}));
  vi.stubGlobal("fetch",get);
  for (const host of ["images.oss-cn-beijing.aliyuncs.com.example.org","images.oss-cn-beijing-internal.aliyuncs.com"]) {
    await expect(renderPixelImage({url:"https://"+host+"/private?signature=secret"}))
      .rejects.toMatchObject({message:"IMAGE_HOST_BLOCKED "+host});
  }
  expect(get).not.toHaveBeenCalled();
  await expect(renderPixelImage({url:"https://sample-art.oss-cn-beijing.aliyuncs.com/test"})).rejects.toThrow("IMAGE_HTTP_403");
  expect(get.mock.calls[0][1].headers).toBeUndefined();
});

it("reuses the v3 task after a blocked image without resubmitting",async()=>{
  const {checkImageOnce}=await import("../lib/paratera");
  vi.stubEnv("PARATERA_IMAGE_MODEL","WanX2.1-T2I-Turbo");
  vi.stubEnv("PARATERA_IMAGE_CHECK","3");
  ai.mockResolvedValueOnce(Response.json({task_id:"sample-id"}))
    .mockImplementation(async()=>Response.json({output:{task_status:"SUCCEEDED",results:[{url:"https://example.org/private"}]}}));
  vi.useFakeTimers();
  try {
    for(let i=0;i<2;i++){
      const result=checkImageOnce();
      await vi.advanceTimersByTimeAsync(3200);
      expect((await result).url).toContain("example.org");
    }
    expect(calls()).toHaveLength(1);
    expect(ai).toHaveBeenCalledTimes(3);
  } finally { vi.useRealTimers(); }
});
