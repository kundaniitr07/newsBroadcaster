const HI_NUM = "०१२३४५६७८९";
const HI_NUM_MAP: Record<string, string> = {
  "०": "0", "१": "1", "२": "2", "३": "3", "४": "4",
  "५": "5", "६": "6", "७": "7", "८": "8", "९": "9",
};

function transliterateBasic(input: string): string {
  return input
    .split("")
    .map((ch) => {
      if (HI_NUM.includes(ch)) return HI_NUM_MAP[ch];
      return ch;
    })
    .join("");
}

export function slugify(input: string): string {
  const t = transliterateBasic(input.trim().toLowerCase());
  const cleaned = t
    .replace(/[ऀ-ॿ]+/g, (m) => `${m}`)
    .replace(/[^\w\s\-ऀ-ॿ]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "");
  return cleaned || `article-${Date.now()}`;
}
