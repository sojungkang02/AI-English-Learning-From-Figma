import { randomUUID } from "node:crypto";

export class BudgetBlocked extends Error {}
export class ParateraError extends Error {}

const model = "DeepSeek-V4.1-Flash";
const endpoint = "https://llmapi.paratera.com/v1/chat/completions";
const limit = 300_000_000; // Lifetime total for this ledger, in millionths of CNY.
const maxOutput = 8192;
const unavailable = "预算记录不可用，已暂停付费请求";

// Turso HTTP pipeline uses SQLite integer strings. No prompts or keys in the ledger.
async function execute(sql: string, values: (string | number | null)[]) {
  try {
    const url = new URL(process.env.AI_LEDGER_URL || "");
    const token = process.env.AI_LEDGER_TOKEN?.trim();
    if (
      !token ||
      url.protocol !== "https:" ||
      !url.hostname.endsWith(".turso.io") ||
      url.username ||
      url.password ||
      url.port ||
      url.pathname !== "/" ||
      url.search ||
      url.hash
    )
      throw new Error();
    const args = values.map((value) =>
      value === null
        ? { type: "null" }
        : {
            type: typeof value === "number" ? "integer" : "text",
            value: String(value),
          },
    );
    const response = await fetch(url.origin + "/v2/pipeline", {
      method: "POST",
      redirect: "error",
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + token,
      },
      body: JSON.stringify({
        requests: [{ type: "execute", stmt: { sql, args } }, { type: "close" }],
      }),
    });
    if (!response.ok) throw new Error();
    const result = (await response.json()).results[0].response.result;
    if (!Array.isArray(result.rows)) throw new Error();
    return result.rows;
  } catch {
    throw new BudgetBlocked(unavailable);
  }
}

function tokens(value: unknown): number | null {
  return typeof value === "number" &&
    Number.isSafeInteger(value) &&
    value >= 0 &&
    value <= 10_000_000
    ? value
    : null;
}

export async function parateraChat(
  stage: string,
  messages: { role: string; content: string }[],
) {
  const key = process.env.PARATERA_API_KEY?.trim();
  if (!key) throw new ParateraError("请设置 PARATERA_API_KEY 或使用 mock 模式");
  const body = JSON.stringify({
    model,
    messages,
    stream: false,
    max_tokens: maxOutput,
    response_format: { type: "json_object" },
  });
  const bytes = Buffer.byteLength(body);
  if (bytes > 128 * 1024) throw new ParateraError("请求过长，请缩短内容");
  // School rate card: 2 CNY/M input, 8 CNY/M output. Ignore cache discounts.
  // Bytes plus framing allowance are a conservative estimate, not a billing guarantee.
  const reserve = (bytes + 4096) * 2 + maxOutput * 8;
  const id = await reserveCall(model, stage, reserve);
  let status = 0;
  let data;
  try {
    const response = await fetch(endpoint, {
      method: "POST",
      redirect: "error",
      cache: "no-store",
      signal: AbortSignal.timeout(90000),
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + key,
      },
      body,
    });
    status = response.status;
    data = await response.json();
  } catch {
    // No blind retry after a timeout or an unreadable response.
  }
  const input = tokens(data?.usage?.prompt_tokens);
  const output = tokens(data?.usage?.completion_tokens);
  const total = data?.usage?.total_tokens;
  const known =
    input !== null &&
    input > 0 &&
    output !== null &&
    output > 0 &&
    (total === undefined || total === input + output);
  const observed = (input ?? 0) * 2 + (output ?? 0) * 8;
  const charged = known ? observed : Math.max(reserve, observed);
  const ok = status >= 200 && status < 300 && !!data?.choices?.[0];
  const saved = await execute(
    `UPDATE paratera_calls SET status=?,http_status=?,
    input_tokens=?,output_tokens=?,held_micro_cny=? WHERE id=? AND status='reserved'
    RETURNING id`,
    [
      ok ? (known ? "reported" : "unknown") : "failed",
      status || null,
      input,
      output,
      charged,
      id,
    ],
  );
  if (saved.length !== 1) throw new BudgetBlocked(unavailable);
  if (status === 401) throw new ParateraError("Paratera 请求失败 401 " + authReason(data?.error));
  if (!ok)
    throw new ParateraError("Paratera 请求失败 " + (status || "网络超时"));
  return data.choices[0];
}

// Gateways may echo credentials and account details. Only return fixed labels.
function authReason(error: unknown): string {
  if (!error || typeof error !== "object") return "UNKNOWN";
  const { type, code, message } = error as Record<string, unknown>;
  const detail = [type, code, message]
    .filter((v) => typeof v === "string")
    .join(" ")
    .toLowerCase()
    .replace(/[_-]/g, " ");
  if (/key model access denied|not allowed to access model|无权访问模型/.test(detail))
    return "MODEL_ACCESS";
  if (/ip (address )?(not allowed|blocked|forbidden|not in whitelist)|ip白名单/.test(detail))
    return "IP_ACCESS";
  if (/invalid api key|api key (is )?(invalid|expired|revoked)|invalid token|密钥无效/.test(detail))
    return "KEY_INVALID";
  if (/missing api key|no api key provided|missing authorization/.test(detail))
    return "KEY_MISSING";
  return "UNKNOWN";
}

async function reserveCall(model: string, stage: string, reserve: number, id: string = randomUUID()) {
  // Single conditional write serializes competing reservations across instances.
  const rows = await execute(
    `INSERT INTO paratera_calls(id,model,stage,held_micro_cny)
    SELECT ?,?,?,? WHERE (SELECT COALESCE(SUM(held_micro_cny),0) FROM paratera_calls)
    <= ? RETURNING id`,
    [id, model, stage, reserve, limit - reserve],
  );
  if (rows.length !== 1 || rows[0][0].value !== id)
    throw new BudgetBlocked("测试预算不足，已暂停付费请求");

  return id;
}

const turbo = "WanX2.1-T2I-Turbo";
export function selectedImageModel() {
  return process.env.PARATERA_IMAGE_MODEL?.trim() === turbo ? turbo : "GLM-CogView3-Flash";
}

function imageReason(payload: any) {
  const error = payload?.error ?? payload;
  const auth = authReason(error);
  if (auth !== "UNKNOWN") return auth;
  const text = [error, error?.message, error?.code, error?.param, error?.type, payload?.detail, payload?.msg]
    .filter(v => typeof v === "string").join(" ").toLowerCase().replace(/_/g," ");
  if (/insufficient|balance|quota|余额|欠费|额度/.test(text)) return "QUOTA";
  if (/content filter|sensitive|safety|moderation|敏感|审核/.test(text)) return "CONTENT";
  if (/invalid model|model not found|unsupported model|model group|model does not exist|no available model|模型不存在|模型不可用/.test(text)) return "MODEL";
  if (/too long|max length|maximum length|too many tokens|长度|超长/.test(text)) return "LENGTH";
  if (/resolution|size|尺寸|分辨率/.test(text)) return "SIZE";
  if (/prompt|提示词/.test(text)) return "PROMPT";
  if (/invalid parameter|missing required|unsupported param|参数/.test(text)) return "PARAMETER";
  return "UNKNOWN";
}

export function recoveryTask() {
  return selectedImageModel() === turbo ? process.env.PARATERA_IMAGE_TASK_ID?.trim() : undefined;
}

const sampleId = "wanx-turbo-check-v3";
export async function checkImageOnce() {
  const existing = recoveryTask();
  if (existing) return requestImage("", undefined, existing);
  const version = process.env.PARATERA_IMAGE_CHECK;
  const id = selectedImageModel() !== turbo ? "pixel-check-v1"
    : version === "3" ? sampleId : version === "2" ? "wanx-turbo-check-v2" : "wanx-turbo-check-v1";
  if (id === sampleId) {
    await execute("CREATE TABLE IF NOT EXISTS image_samples (id TEXT PRIMARY KEY, task TEXT NOT NULL)", []);
    const saved = await execute("SELECT task FROM image_samples WHERE id=?", [id]);
    if (saved.length) return requestImage("", undefined, saved[0][0].value);
  }
  return requestImage("像素画，一只水豚在海边捡起塑料瓶，蓝天白云，横构图，无文字。", id);
}

export function parateraImage(prompt: string) {
  return requestImage(prompt);
}

async function requestImage(prompt: string, checkId?: string, existing?: string) {
  const key = process.env.PARATERA_API_KEY?.trim();
  if (!key) throw new ParateraError("缺少图片服务密钥");
  // Turbo: one image at the school rate. Flash retains the existing safety hold.
  const imageModel = selectedImageModel();
  const id = existing ? null : await reserveCall(imageModel, checkId ? "image_check" : "image", 200_000, checkId);
  let status = 0;
  let ok = false;
  try {
    const wan = imageModel === turbo;
    const signal = AbortSignal.timeout(120000);
    const headers = { Authorization: "Bearer " + key, "Content-Type": "application/json" };
    const call = async (path: string, body?: object) => {
      const response = await fetch("https://llmapi.paratera.com/v1/" + path, {
        method: body ? "POST" : "GET", redirect: "error", cache: "no-store",
        signal, headers, body: body ? JSON.stringify(body) : undefined,
      });
      status = response.status;
      const json = await response.json().catch(() => null);
      if (!response.ok || !json || json.error) {
        const reason = imageReason(json);
        console.warn("[ComicLingo] image HTTP", status, reason);
        throw new ParateraError("HTTP " + status + " " + reason);
      }
      return json;
    };
    let payload = existing ? { task_id: existing } : wan
      ? await call("p003/text2image", {
          model: imageModel, input: { prompt }, parameters: { size: "1024*1024", n: 1 },
        })
      : await call("images/generations", { model: imageModel, prompt });
    if (wan) {
      const task = payload.output?.task_id ?? payload.data?.output?.task_id ??
        payload.data?.task_id ?? payload.task_id;
      if (typeof task !== "string" || !/^[a-zA-Z0-9_-]{1,160}$/.test(task))
        throw new ParateraError("WANX_TASK_ID " + imageReason(payload));
      if (checkId === sampleId)
        await execute("INSERT INTO image_samples(id,task) VALUES(?,?)", [sampleId, task]);
      // Only the first POST creates an image. Never submit again on timeout.
      for (let poll = 0; ; poll++) {
        if (poll >= 40 || signal.aborted) throw new ParateraError("WANX_TIMEOUT");
        await new Promise(resolve => setTimeout(resolve, 3000));
        const result = await call("p003/tasks/" + task);
        const output = result.output ?? result.data?.output ?? result.data ?? result;
        const state = String(output.task_status ?? output.status ?? "").toUpperCase();
        if (["PENDING","RUNNING","QUEUED","PROCESSING"].includes(state)) continue;
        if (state && !["SUCCEEDED","SUCCESS","COMPLETED"].includes(state))
          throw new ParateraError("WANX_TASK_FAILED " + imageReason(output));
        payload = { data: output.results ?? output.images ?? output };
        break;
      }
    }
    const item = payload?.data?.[0] ?? payload?.data?.images?.[0] ?? payload?.images?.[0] ?? payload?.output?.results?.[0] ?? payload?.data ?? payload;
    const raw = typeof item === "string" ? item : item?.url ?? item?.image_url ?? item?.image;
    const value = typeof raw === "string" ? raw.trim() : raw?.url;
    const image = typeof value === "string" && /^data:image\/(png|jpeg|webp);base64,/.test(value)
      ? { b64_json: value.split(",")[1] }
      : { url: value, b64_json: item?.b64_json ?? item?.base64 };
    if (!image.url && !image.b64_json) console.warn("[ComicLingo] image HTTP",status,"UNEXPECTED_FORMAT");
    if (!image?.url && !image?.b64_json) throw new ParateraError("图片响应格式异常");
    ok = true;
    return image;
  } finally {
    if (id) {
    const saved = await execute(
      "UPDATE paratera_calls SET status=?,http_status=? WHERE id=? AND status='reserved' RETURNING id",
      [ok ? "unknown" : "failed", status || null, id],
    );
    if (saved.length !== 1) throw new BudgetBlocked(unavailable);
    }
  }
}
