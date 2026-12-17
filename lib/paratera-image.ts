import sharp from "sharp";
import { parateraImage } from "./paratera";
import type { ImageContext } from "./comic-art";
import type { ImageProvider } from "./providers";

const maxBytes = 8 * 1024 * 1024;

async function download(source: string) {
  const url = new URL(source);
  // Never send the school key to an image host or follow signed redirects.
  if (url.protocol !== "https:" || url.username || url.password || url.port ||
      !/(^|\.)(bigmodel\.cn|paratera\.com|zhipuai\.cn|z\.ai)$/.test(url.hostname))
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
      const prompt = [
        "青少年英语学习漫画，单幅全彩插画，不分格，不要文字、对话框或水印。保持角色外形、服装和配色一致。",
        "固定画风：16-bit pixel art，精致复古像素游戏场景，清晰方形像素、深棕轮廓、阶梯式明暗，暖奶油色、橙色、薄荷绿。禁止写实、3D、平滑渐变、抗锯齿。横向构图，所有角色和关键动作放在画面中央横向区域。",
        context?.cast ? "主角：" + JSON.stringify(context.cast) : "",
        "角色：" + context?.characters.join("；"),
        "第" + (index + 1) + "幕：" + scene,
      ].join("\n");
      const image = await parateraImage(prompt);
      step = "download";
      const bytes = typeof image.b64_json === "string" && image.b64_json.length <= 12_000_000
        ? Buffer.from(image.b64_json, "base64") : await download(image.url);
      if (bytes.length > maxBytes) throw new Error("图片过大");
      step = "decode";
      const raster = sharp(bytes, { limitInputPixels: 5000000 });
      const { format } = await raster.metadata();
      if (!["png", "jpeg", "webp"].includes(format)) throw new Error("图片格式异常");
      const output = await raster.resize(512, 288, { fit: "cover", kernel: "nearest" })
        .png({ palette: true, colours: 192, dither: 0 }).toBuffer();
      return "data:image/png;base64," + output.toString("base64");
    } catch {
      this.stopped = true;
      console.warn("[ComicLingo] Paratera image unavailable, using local artwork", step);
      throw new Error("已切换本地插画");
    }
  }
}
