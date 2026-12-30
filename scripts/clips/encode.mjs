// Turns a video into the six files the site needs for one clip.
// node scripts/clips/encode.mjs <zone|hold|lane|point> <video file> [start second] [length in seconds] [still at second]
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, statSync } from "node:fs";
import path from "node:path";

const NAMES = ["zone", "hold", "lane", "point"];
const [name, video, start = "0", length = "3.5", still = start] = process.argv.slice(2);
if (!NAMES.includes(name) || !video || !existsSync(video)) {
  console.error(`Usage: node scripts/clips/encode.mjs <${NAMES.join("|")}> <video file> [start second] [length in seconds] [still at second]`);
  process.exit(1);
}
const out = path.resolve(import.meta.dirname, "../../client/public/clips");
const fill = (w, h) => `scale=${w}:${h}:force_original_aspect_ratio=increase:flags=lanczos,crop=${w}:${h}`;
const run = (args, file, from = start) => {
  const result = spawnSync("ffmpeg", ["-v", "error", "-y", "-ss", from, ...args, path.join(out, file)], { stdio: "inherit" });
  if (result.status !== 0) process.exit(result.status ?? 1);
};
const cut = ["-t", length, "-i", video, "-an"];
const av1 = ["-c:v", "libsvtav1", "-preset", "5", "-pix_fmt", "yuv420p"];
const h264 = ["-c:v", "libx264", "-preset", "slow", "-pix_fmt", "yuv420p", "-movflags", "+faststart"];

run([...cut, "-vf", `${fill(960, 540)},fps=30`, ...av1, "-crf", "43", "-g", "60"], `${name}.webm`);
run([...cut, "-vf", `${fill(960, 540)},fps=30`, ...h264, "-crf", "30"], `${name}.mp4`);
run([...cut, "-vf", `${fill(480, 270)},fps=24`, ...av1, "-crf", "52", "-g", "84"], `${name}-sm.webm`);
run([...cut, "-vf", `${fill(480, 270)},fps=24`, ...h264, "-crf", "34"], `${name}-sm.mp4`);
run(["-i", video, "-frames:v", "1", "-vf", fill(640, 360), "-c:v", "libwebp", "-quality", "52"], `${name}.webp`, still);
run(["-i", video, "-frames:v", "1", "-vf", fill(480, 270), "-c:v", "libwebp", "-quality", "42"], `${name}-sm.webp`, still);
for (const file of readdirSync(out).filter(file => file.startsWith(name))) console.log(file, `${Math.round(statSync(path.join(out, file)).size / 1024)} KB`);
