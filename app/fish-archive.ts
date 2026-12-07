import { partners, type PlayerFishId } from "./partners";

export const localFish = {
  crucian: { name: "鲫鱼", habitat: "淡水", home: "江河、池塘", feature: "身体侧扁，嘴边没有须", diet: "水草、小虫", feeding: "杂食", scientific: "Carassius auratus", source: "https://swj.sh.gov.cn/swyw/20200815/87e3bf698c0e49fba481238c8b44232a.html" },
  grasscarp: { name: "草鱼", habitat: "淡水", home: "江河、湖泊", feature: "身体细长，背部灰绿", diet: "成鱼主要吃水草", feeding: "吃水草", scientific: "Ctenopharyngodon idella", source: "https://nyncw.sh.gov.cn/bwbdscl/20240422/c64324489a504c6b89a70d76ed7778da.html" },
  silvercarp: { name: "鲢鱼", habitat: "淡水", home: "江河、湖泊上层", feature: "银白鱼身，眼睛长得低", diet: "主要滤食浮游植物", feeding: "滤食", scientific: "Hypophthalmichthys molitrix", source: "https://swj.sh.gov.cn/swyw/20200815/7b6addd3a06f4ee5bfc2faf633e48165.html" },
  anchovy: { name: "日本鳀", habitat: "海水", home: "黄海、东海等近海", feature: "小银鱼，嘴裂很长", diet: "滤食小小的浮游动物", feeding: "滤食", scientific: "Engraulis japonicus", source: "https://fishdb.sinica.edu.tw/taxon/380976-fishdb" },
  jackmackerel: { name: "日本竹筴鱼", habitat: "海水", home: "中国沿海等西北太平洋海域", feature: "尾柄旁有一排硬鳞", diet: "小虾等甲壳动物、小鱼", feeding: "捕食小鱼", scientific: "Trachurus japonicus", source: "https://fishdb.sinica.edu.tw/taxon/381555-fishdb" },
  mullet: { name: "鲻鱼", habitat: "河口与海水", home: "河口、近岸浅海", feature: "两片背鳍隔得远", diet: "藻类和泥沙中的有机碎屑", feeding: "吃藻和碎屑", scientific: "Mugil cephalus", source: "https://fishdb.sinica.edu.tw/taxon/381182-fishdb" },
} as const;

export type LocalFishId = keyof typeof localFish;
export type SpeciesId = PlayerFishId | LocalFishId;

const partnerTraits: Record<PlayerFishId, [habitat: string, home: string, feature: string]> = {
  sturgeon: ["江海洄游", "长江和近海", "尖吻、成排骨板"],
  alligator: ["淡水", "浙江长兴 · 淡水湿地", "宽短的嘴、背上有甲片"],
  croaker: ["海水", "浙江舟山 · 东海", "金黄鱼身、鱼鳔会发声"],
  sucker: ["淡水", "长江水系", "幼鱼背鳍像帆"],
  hairtail: ["海水", "浙江舟山 · 东海", "银亮细长，像条丝带"],
  minnow: ["淡水", "广东白云山 · 淡水溪流", "身侧一道亮线"],
  orca: ["海水", "世界多处海域 · 黄海有记录", "眼睛后方有白斑"],
  whitetip: ["海水", "温暖的远洋表层", "长胸鳍，鳍尖是白色"],
  humpback: ["海水", "开阔海洋", "胸鳍特别长"],
  mosasaur: ["史前海水", "晚白垩世的海洋", "四肢像船桨"],
};

export function isLocalFish(id: string): id is LocalFishId {
  return Object.hasOwn(localFish, id);
}

export function speciesProfile(id: SpeciesId) {
  if (isLocalFish(id)) {
    return { ...localFish[id], group: "硬骨鱼", chinese: true, image: `/fish/${id}.webp` };
  }
  const partner = partners.find(fish => fish.id === id)!;
  const [habitat, home, feature] = partnerTraits[id];
  const feeding = id === "hairtail" || id === "orca" || id === "whitetip" ? "捕食小鱼" : undefined;
  return { name: partner.name, group: partner.group, habitat, home, feature, feeding,
    diet: undefined, chinese: partner.collection === "中国水域", image: `/partners/${id}.webp` };
}
