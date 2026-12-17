import sharp from "sharp";
import { BudgetBlocked, parateraImage } from "./paratera";
import type { ImageContext } from "./comic-art";
import type { ImageProvider } from "./providers";

const maxBytes = 8 * 1024 * 1024;

async function download(source: string) {
  const url = new URL(source);
  // Never send the school key to an image host or follow signed redirects.
  if (url.protocol !== "https:" || url.username || url.password || url.port ||
      !/(^|\.)(dashscope-result-[a-z0-9-]+\.oss(?:-accelerate|-[a-z0-9-]+)?\.aliyuncs\.com|bigmodel\.cn|paratera\.com|zhipuai\.cn|z\.ai)$/.test(url.hostname))
    throw new Error("图片来源未获允许");
  const response = await fetch(url, {
    redirect: "error", cache: "no-store", signal: AbortSignal.timeout(15000),
  });
  if (!response.ok || !response.body) throw new Error("图片下载失败");
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let length = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    length += value.byteLength;
    if (length > maxBytes) {
      await reader.cancel();
      throw new Error("图片过大");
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
        "角色：" + (cast || "").slice(0,120),
      ].join("\n");
      const image = await parateraImage(prompt);
      step = "download";
      return await renderPixelImage(image, () => { step = "decode"; });
    } catch (error) {
      this.stopped = true;
      console.warn("[ComicLingo] Paratera image unavailable, using local artwork", step, error instanceof BudgetBlocked ? "BUDGET" : error instanceof Error && error.name==="TimeoutError" ? "TIMEOUT" : "FAILED");
      throw new Error("已切换本地插画");
    }
  }
}

export async function renderPixelImage(image: {url?:string; b64_json?:string}, onDecode = () => {}) {

      const bytes = typeof image.b64_json === "string" && image.b64_json.length <= 12_000_000
        ? Buffer.from(image.b64_json, "base64") : await download(image.url || "");
      if (bytes.length > maxBytes) throw new Error("图片过大");
      onDecode();
      const raster = sharp(bytes, { limitInputPixels: 5000000 });
      const { format } = await raster.metadata();
      if (!["png", "jpeg", "webp"].includes(format)) throw new Error("图片格式异常");
      const grid = await raster.resize(256, 144, { fit: "cover", kernel: "nearest" })
        .png({ palette: true, colours: 192, dither: 0 }).toBuffer();
      const output = await sharp(grid).resize(512,288,{kernel:"nearest"}).png().toBuffer();
      return "data:image/png;base64," + output.toString("base64");
}
