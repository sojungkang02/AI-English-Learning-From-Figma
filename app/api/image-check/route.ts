import { BudgetBlocked, recoveryTask, selectedImageModel, checkImageOnce, ParateraError } from "../../../lib/paratera";
import { renderPixelImage } from "../../../lib/paratera-image";

export const dynamic = "force-dynamic";

function page(content: string, status = 200) {
  return new Response('<meta charset="utf-8"><meta name="viewport" content="width=device-width"><h2>ComicLingo · 이미지 확인</h2>' + content, {
    status, headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "Content-Security-Policy": "default-src 'none'; img-src data:; form-action 'self'; frame-ancestors 'none'",
    },
  });
}

function enabled() {
  return ["1","2","3"].includes(process.env.PARATERA_IMAGE_CHECK || "") && process.env.IMAGE_PROVIDER === "paratera";
}

export function GET() {
  if (!enabled()) return page("테스트 비활성화", 404);
  if (recoveryTask()) return page('<form method="post"><button>기존 작업 결과 조회</button></form>');
  if (process.env.PARATERA_IMAGE_CHECK === "3" && selectedImageModel() === "WanX2.1-T2I-Turbo")
    return page('<p>WanX Turbo · 처음 한 장만 약 0.20위안, 이후 저장된 작업 조회</p><form method="post"><button>한 장 확인</button></form>');
  return page('<p>' + selectedImageModel() + ' · 이미지 1장 · 내부 예산 0.20위안 차감 · 실제 과금은 학교 요금제 기준</p><form method="post"><button>한 장 테스트</button></form>');
}

export async function POST(req: Request) {
  if (!enabled() || req.headers.get("origin") !== "https://" + req.headers.get("host"))
    return page("테스트 설정과 접속 주소를 확인해 주세요.", 403);
  try {
    const image = await checkImageOnce();
    const src = await renderPixelImage(image);
    return page('<p>성공</p><img alt="테스트 이미지" src="' + src + '">');
  } catch (error) {
    if (error instanceof BudgetBlocked) return page("이미 실행했거나 예산 기록이 불가능합니다.", 409);
    if (error instanceof ParateraError) return page(error.message, 422);
    return page(error instanceof Error && error.name === "TimeoutError" ? "TIMEOUT" : "TASK_NETWORK", 502);
  }
}
