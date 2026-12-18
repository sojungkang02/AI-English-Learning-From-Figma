import { createAdventure } from "./adventure";
import { loadComic } from "./quiz";

// One local Render instance, same lifetime as its temporary SQLite database.
// Keep only IDs, never six encoded images, in the polling registry.
type Job = { progress: number; id: string; comicId?: string; error?: string };
const jobs = new Map<string, Job>();

export function scheduleAdventure(
  user: string,
  input: Parameters<typeof createAdventure>[1],
  schedule: (work: () => Promise<void>) => void,
) {
  const current = jobs.get(user);
  if (current && !current.error && !current.comicId)
    return { jobId: current.id, progress:current.progress };
  const job: Job = { id: crypto.randomUUID(), progress:0 };
  jobs.set(user, job);
  const forget = () => {
    if (jobs.get(user) === job) jobs.delete(user);
  };
  try {
    schedule(async () => {
      try {
        const result = await createAdventure(user, input, percent => { job.progress = Math.max(job.progress,percent); });
        job.comicId = result.comic.id;
      } catch (error) {
        job.error = error instanceof Error && error.message ? error.message : "生成失败";
      } finally {
        setTimeout(forget, 15 * 60_000).unref();
      }
    });
  } catch (error) {
    forget();
    throw error;
  }
  return { jobId: job.id, progress:job.progress };
}

export function adventureStatus(user: string, id: string) {
  const job = jobs.get(user);
  if (!job || job.id !== id) throw new Error("生成任务已过期或服务已重启，请先检查学习记录。");
  if (job.error) throw new Error(job.error);
  if (!job.comicId) return { jobId: id, progress:job.progress };
  const { questions, ...comic } = loadComic(user, job.comicId);
  return { comic };
}
