import { refreshPublishedGuide } from "./lib/refresh-published-guide.mjs";
import { TOPIC_LABELS, REGION_LABELS } from "./build-guide-hub.mjs";
import fs from "node:fs/promises";
import path from "node:path";
import { CATEGORY_MAP } from "./lib/site-config.mjs";
import {
  buildPostPage,
  readJson,
  savePostMeta,
  writeFileUtf8
} from "./lib/static-site-utils.mjs";

const rootDir = process.cwd();
const sourceArg = process.argv[2];

if (!sourceArg) {
  console.error("Usage: npm run publish:post -- content/queue/your-post.json");
  process.exit(1);
}

const sourcePath = path.resolve(rootDir, sourceArg);
const raw = await readJson(sourcePath);
const category = CATEGORY_MAP[raw.category];

if (!Object.hasOwn(CATEGORY_MAP, raw.category)) {
  console.error(`Unknown category: ${raw.category}`);
  process.exit(1);
}

if (!Object.hasOwn(TOPIC_LABELS, raw.directory?.topic) || !Object.hasOwn(REGION_LABELS, raw.directory?.region)) {
  throw new Error("Queue entry requires directory.topic and directory.region");
}

if (typeof raw.slug !== "string" || !/^[\p{L}\p{N}]+(?:-[\p{L}\p{N}]+)*$/u.test(raw.slug)) {
  throw new Error("Expected a single article slug");
}
const target = path.join(rootDir, raw.slug);
try {
  await fs.lstat(target);
  throw new Error("Article path already exists: " + raw.slug);
} catch (error) {
  if (error.code !== "ENOENT") throw error;
}

const now = new Date().toISOString();
const post = {
  slug: raw.slug,
  title: raw.title,
  description: raw.description,
  summary: raw.summary,
  category: raw.category,
  directory: raw.directory,
  editorialReview: raw.editorialReview,
  categoryName: category.name,
  image: raw.image || null,
  reviewNote: raw.reviewNote || "공식 채널 재확인 권장",
  sections: raw.sections || [],
  publishedAt: raw.publishedAt || now,
  modifiedAt: now
};

if (!post.slug || !post.title || !post.description || !post.summary) {
  console.error("slug, title, description, summary are required.");
  process.exit(1);
}

const postHtml = await buildPostPage(rootDir, post);
await writeFileUtf8(path.join(rootDir, post.slug, "index.html"), postHtml);
await savePostMeta(rootDir, post);

await refreshPublishedGuide(rootDir, post);

const donePath = sourcePath.replace(/\.json$/i, ".done.json");
await fs.rename(sourcePath, donePath);
console.log(JSON.stringify({ ok: true, slug: post.slug, title: post.title, category: post.categoryName }, null, 2));
