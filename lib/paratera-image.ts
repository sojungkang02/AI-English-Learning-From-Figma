import sharp from "sharp";
import { BudgetBlocked, ParateraError, parateraImage } from "./paratera";
import type { ImageContext } from "./comic-art";
import type { ImageProvider } from "./providers";

const maxBytes = 8 * 1024 * 1024;

function trustedUrl(source: string, base?: URL) {
  let url: URL;
  try { url = new URL(source, base); }
  catch { throw new ParateraError("IMAGE_URL_INVALID"); }
  // OSS public regional bucket endpoints only. Exclude internal/VPC endpoints.
  const host = url.hostname.replace(/\.$/, "");
  const oss = /^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]\.oss-(?:accelerate(?:-overseas)?|(?:cn|ap|us|eu|me|sa|na|af)-[a-z]+(?:-\d+|-acdr-\d+)?)\.aliyuncs\.com$/;
  const official = /(^|\.)(bigmodel\.cn|paratera\.com|zhipuai\.cn|z\.ai|dashscope\.aliyuncs\.com)$/;
  if (url.username || url.password || url.port)
    throw new ParateraError("IMAGE_URL_AUTH_OR_PORT");
  if (!(oss.test(host) || official.test(host) || /^(?:dashscope-result|wanx-result)(?:-[a-z0-9-]+)?\.oss\.aliyuncs\.com$/.test(host))) {
    // Never include a signed path, query or full server response.
    const domain = /^[a-z0-9.-]{1,253}$/.test(host) && /\.[a-z]{2,}$/.test(host)
      ? " " + host : "";
    throw new ParateraError("IMAGE_HOST_BLOCKED" + domain);
  }
  if (url.protocol === "http:") url.protocol = "https:";
  if (url.protocol !== "https:") throw new ParateraError("IMAGE_URL_INVALID");
  return url;
}

async function download(source: string) {
  const signal = AbortSignal.timeout(30000);
  let url = trustedUrl(source);
  let response: Response;
  // Re-check each redirect. Never attach the API key to image downloads.
  for (let hop = 0; ; hop++) {
    response = await fetch(url, {redirect:"manual", cache:"no-store", signal})
      .catch(() => { throw new ParateraError(signal.aborted ? "IMAGE_TIMEOUT" : "IMAGE_NETWORK"); });
    if (![301,302,303,307,308].includes(response.status)) break;
    await response.body?.cancel();
    const location = response.headers.get("location");
    if (!location || hop >= 2) throw new ParateraError("IMAGE_REDIRECT");
    url = trustedUrl(location, url);
  }
  if (!response.ok || !response.body) throw new ParateraError("IMAGE_HTTP_" + response.status);
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let length = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    length += value.byteLength;
    if (length > maxBytes) {
      await reader.cancel();
      throw new ParateraError("IMAGE_TOO_LARGE");
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks);
}

export class ParateraImage implements ImageProvider {
  private stopped = false;

  async generate(scene: string, index: number, _style: string, context?: ImageContext) {
    if (this.stopped) throw new Error("图片生成已暂停");
    let step = "request";
    try {
      const shot = ["全景交代环境","特写关键物体","侧面近景观察","俯视中景","低角度动作","远景收尾"][index];
      const pet = context?.cast?.pet;
      const cast = pet ? [pet.species, pet.outfitDescription,
        ...context.cast!.additional.map(c => c.appearance)].join(" ") : context?.characters.join("; ");
      // Keep action and framing ahead of any repeated character descriptions.
      const prompt = [
        "16-bit pixel art，复古像素游戏，清晰像素块，深棕描边，暖橙和薄荷绿。关键人物与动作居中，单幅横向儿童漫画，无文字无边框。",
        shot + "：" + scene.split(" Pet expression:")[0].slice(0,260),
        ...(context && !pet ? ["主题：" + context.idea.slice(0,120)] : []),
        "角色外观参考，仅画本镜出场者：" + (cast || "").slice(0,120),
      ].join("\n");
      const image = await parateraImage(prompt);
      step = "download";
      return await renderPixelImage(image, () => { step = "decode"; });
    } catch (error) {
      this.stopped = true;
      console.warn("[ComicLingo] Paratera image unavailable, using local artwork", step, error instanceof ParateraError ? error.message : error instanceof BudgetBlocked ? "BUDGET" : error instanceof Error && error.name==="TimeoutError" ? "TIMEOUT" : "FAILED");
      throw new Error("已切换本地插画");
    }
  }
}

export async function renderPixelImage(image: {url?:string; b64_json?:string}, onDecode = () => {}) {

  const encoded = image.b64_json;
  if (typeof encoded === "string" && encoded.length > 12000000)
    throw new ParateraError("IMAGE_TOO_LARGE");
  const bytes = typeof encoded === "string" && encoded
    ? Buffer.from(encoded.replace(/^data:image\/[a-z0-9]+;base64,/i, ""), "base64")
    : await download(image.url || "").catch(error => {
        if (error instanceof ParateraError) throw error;
        throw new ParateraError("IMAGE_READ");
      });
  if (bytes.length > maxBytes) throw new ParateraError("IMAGE_TOO_LARGE");
  onDecode();
  try {
    const raster = sharp(bytes, {limitInputPixels: 5000000});
    const { format } = await raster.metadata();
    if (!["png", "jpeg", "webp", "heif"].includes(format))
      throw new ParateraError("IMAGE_FORMAT");
    const grid = await raster.resize(256, 144, {fit:"cover", kernel:"nearest"})
      .png({palette:true, colours:192, dither:0}).toBuffer();
    const output = await sharp(grid).resize(512,288,{kernel:"nearest"}).png().toBuffer();
    return "data:image/png;base64," + output.toString("base64");
  } catch (error) {
    if (error instanceof ParateraError) throw error;
    throw new ParateraError("IMAGE_DECODE");
  }
}
