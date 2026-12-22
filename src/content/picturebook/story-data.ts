import "server-only";
import { promises as fs } from "fs";
import path from "path";

export interface StoryText {
  page: number;
  body: string;
  image?: string;
}

export interface StoryEntry {
  id: string;
  title: string;
  emoji: string;
  series: string;
  series_category: string;
  desc: string;
  pages: number;
  age: string;
  time: number;
  status: string;
  chars: string[];
  tags: string[];
  text?: StoryText[];
  illustrated: boolean;
  image_dir?: string;
  source: string;
}

let cachedStories: StoryEntry[] | null = null;

function stripMarkdown(s: string): string {
  return s
    .replace(/^#+\s*/gm, "")          // 去掉 # ## ### 标题
    .replace(/^---+\s*$/gm, "")        // 去掉 --- 分隔
    .replace(/\*\*(.+?)\*\*/g, "$1")   // **粗体** → 粗体
    .replace(/\*(.+?)\*/g, "$1")       // *斜体* → 斜体
    .trim();
}

export async function getAllStories(): Promise<StoryEntry[]> {
  if (cachedStories) return cachedStories;
  
  const filePath = path.join(process.cwd(), "src", "content", "picturebook", "stories.json");
  const raw = await fs.readFile(filePath, "utf-8");
  const main = JSON.parse(raw) as StoryEntry[];

  // 合并额外的单文件故事（如 story-dark-cave.json）
  const extras: StoryEntry[] = [];
  const mergedMain = [...main];
  const extraFiles = ["story-dark-cave.json"];
  for (const fname of extraFiles) {
    try {
      const p = path.join(process.cwd(), "src", "content", "picturebook", fname);
      const r = await fs.readFile(p, "utf-8");
      const data = JSON.parse(r);
      const idx = mergedMain.findIndex((s) => s.id === data.id);
      if (idx >= 0) {
        // 主 stories.json 已有同 id：用 extra 覆盖 text/image/image_dir
        mergedMain[idx] = mergeExtra(data, mergedMain[idx]);
      } else {
        extras.push(mergeExtra(data));
      }
    } catch {
      // 文件不存在则跳过
    }
  }

  cachedStories = [...mergedMain, ...extras];
  return cachedStories;
}

interface ExtraStoryPage {
  page_number: number;
  text?: string;
  image?: string;
}

interface ExtraStory {
  id: string;
  title: string;
  series_id: string;
  age_range: string;
  reading_time: number;
  description: string;
  pages: ExtraStoryPage[];
  characters?: string[];
  tags?: string[];
}

// 用单文件故事覆盖主记录；主记录不存在时也保留完整的独立故事。
function mergeExtra(extra: ExtraStory, mainStory?: StoryEntry): StoryEntry {
  const pages = extra.pages.filter((page) => page.page_number > 0);
  return {
    id: extra.id,
    title: extra.title,
    emoji: mainStory?.emoji ?? "📚",
    series: mainStory?.series ?? "儿童情感引导系列",
    series_category: extra.series_id,
    desc: extra.description,
    pages: pages.length,
    age: extra.age_range,
    time: extra.reading_time,
    status: mainStory?.status ?? "已上线",
    chars: mainStory?.chars?.length ? mainStory.chars : extra.characters ?? [],
    tags: mainStory?.tags ?? extra.tags ?? [],
    text: pages.map((page) => ({
      page: page.page_number,
      body: stripMarkdown(page.text ?? ""),
      image: page.image,
    })),
    illustrated: pages.some((page) => Boolean(page.image)),
    image_dir: `stories/${extra.id}`,
    source: mainStory?.source ?? `src/content/picturebook/story-${extra.id}.json`,
  };
}

export async function getStoryById(id: string): Promise<StoryEntry | null> {
  const stories = await getAllStories();
  return stories.find((s) => s.id === id) || null;
}

export async function getStoriesBySeries(seriesName: string): Promise<StoryEntry[]> {
  const stories = await getAllStories();
  return stories.filter((s) => s.series === seriesName);
}

export async function getStoriesByCharacter(charName: string): Promise<StoryEntry[]> {
  const stories = await getAllStories();
  return stories.filter((s) => s.chars.includes(charName));
}

export async function searchStories(query: string): Promise<StoryEntry[]> {
  const stories = await getAllStories();
  const q = query.toLowerCase();
  return stories.filter(
    (s) =>
      s.title.toLowerCase().includes(q) ||
      s.series.toLowerCase().includes(q) ||
      s.tags.some((t) => t.toLowerCase().includes(q))
  );
}
