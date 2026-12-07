import { partners, type PlayerFishId } from "./partners";

export const localFish = {
  crucian: { name: "鲫鱼", habitat: "淡水", home: "江河、池塘", feature: "身体侧扁，嘴边没有须", diet: "水草、小虫", feeding: "杂食", scientific: "Carassius auratus", source: "https://swj.sh.gov.cn/swyw/20200815/87e3bf698c0e49fba481238c8b44232a.html" },
  grasscarp: { name: "草鱼", habitat: "淡水", home: "江河、湖泊", feature: "身体细长，背部灰绿", diet: "成鱼主要吃水草", feeding: "吃水草", scientific: "Ctenopharyngodon idella", source: "https://nyncw.sh.gov.cn/bwbdscl/20240422/c64324489a504c6b89a70d76ed7778da.html" },
  silvercarp: { name: "鲢鱼", habitat: "淡水", home: "江河、湖泊上层", feature: "银白鱼身，眼睛长得低", diet: "主要滤食浮游植物", feeding: "滤食", scientific: "Hypophthalmichthys molitrix", source: "https://swj.sh.gov.cn/swyw/20200815/7b6addd3a06f4ee5bfc2faf633e48165.html" },
  anchovy: { name: "日本鳀", habitat: "海水", home: "黄海、东海等近海", feature: "小银鱼，嘴裂很长", diet: "滤食小小的浮游动物", feeding: "滤食", scientific: "Engraulis japonicus", source: "https://fishdb.sinica.edu.tw/taxon/380976-fishdb" },
  jackmackerel: { name: "日本竹筴鱼", habitat: "海水", home: "中国沿海等西北太平洋海域", feature: "尾柄旁有一排硬鳞", diet: "小虾等甲壳动物、小鱼", feeding: "捕食小鱼", scientific: "Trachurus japonicus", source: "https://fishdb.sinica.edu.tw/taxon/381555-fishdb" },
  mullet: { name: "鲻鱼", habitat: "河口与海水", home: "河口、近岸浅海", feature: "两片背鳍隔得远", diet: "藻类和泥沙中的有机碎屑", feeding: "吃藻和碎屑", scientific: "Mugil cephalus", source: "https://fishdb.sinica.edu.tw/taxon/381182-fishdb" },
  topmouthgudgeon: {
    name: "麦穗鱼", habitat: "淡水", home: "江河、池塘的水草浅滩",
    feature: "小嘴朝上翘，身体侧面有一条深色细纹",
    diet: "浮游动物、水生昆虫和藻类", feeding: "杂食",
    scientific: "Pseudorasbora parva",
    source: "https://swj.beijing.gov.cn/swdt/ztzl/sstxczl/hhjl/202207/P020220705532907481290.pdf#page=12",
    quiz: {
      question: "看看麦穗鱼的小嘴，嘴巴朝哪个方向开？",
      choices: ["略朝上", "略朝下"], correct: "略朝上",
      explanation: "它的下颌稍微向前上方突出，嘴看起来微微上翘。",
    },
  },
  rosebitterling: {
    name: "高体鳑鲏", habitat: "淡水", home: "长江、珠江等水系的缓流浅水",
    feature: "身形小而高，图里的繁殖期雄鱼腹侧泛红",
    diet: "常吃藻类", feeding: "吃藻和碎屑",
    scientific: "Rhodeus ocellatus",
    source: "https://zkxb.jsu.edu.cn/CN/article/downloadArticleFile.do?attachType=PDF&id=3288#page=1",
    quiz: {
      question: "高体鳑鲏会把卵产进哪种动物体内？",
      choices: ["小虾", "河蚌"], correct: "河蚌",
      explanation: "鱼卵能在河蚌体内发育。幼鱼发育到可以自行游动时，才离开河蚌。",
    },
  },
  weatherloach: {
    name: "泥鳅", habitat: "淡水", home: "池塘、稻田和水沟的泥底",
    feature: "身体细长，嘴边有一簇短须",
    diet: "水蚤、小虫和藻类", feeding: "杂食",
    scientific: "Misgurnus anguillicaudatus",
    source: "https://dfz.jl.gov.cn/jltc/201806/t20180626_5217585.html",
    quiz: {
      question: "在池塘的哪一层更容易找到泥鳅？",
      choices: ["有软泥的池底", "远离水底的水面"], correct: "有软泥的池底",
      explanation: "泥鳅常在有软泥的浅水底部活动，也会钻进泥里。",
    },
  },
  commoncarp: {
    name: "鲤鱼", habitat: "淡水", home: "江河、湖泊和水库的近底层",
    feature: "鳞片较大，嘴边有两对短须",
    diet: "水底的小动物和植物性食物", feeding: "杂食",
    scientific: "Cyprinus carpio",
    source: "https://bwg.shou.edu.cn/2020/0709/c15622a272704/page.htm",
    quiz: {
      question: "鲤鱼和鲫鱼长得有点像，哪条鱼嘴边长着须？",
      choices: ["鲫鱼", "鲤鱼"], correct: "鲤鱼",
      explanation: "鲤鱼有两对短须，鲫鱼嘴边没有须。观察嘴角是区分它们的办法之一。",
    },
  },
  yellowcatfish: {
    name: "黄颡鱼", habitat: "淡水", home: "河流、湖泊和池塘的近底层",
    feature: "腹侧泛黄，上颌的那对须特别长",
    diet: "小虾、水生昆虫和小鱼", feeding: "捕食小鱼",
    scientific: "Pelteobagrus fulvidraco",
    source: "https://dfz.jl.gov.cn/jltc/201807/t20180716_5217588.html",
    quiz: {
      question: "黄颡鱼通常在什么时候出来找食物？",
      choices: ["夜间", "正午"], correct: "夜间",
      explanation: "黄颡鱼常在夜间到水底附近寻找小虾和水生昆虫。",
    },
  },
  gizzardshad: {
    name: "斑鰶", habitat: "河口与海水", home: "中国沿海的港湾与河口",
    feature: "鳃盖后面有一块深色大斑，身侧还有成排的小点",
    diet: "浮游植物，也吃一些浮游动物", feeding: "滤食",
    scientific: "Konosirus punctatus",
    source: "https://www.fx361.com/page/2019/0730/5366065.shtml",
    quiz: {
      question: "斑鰶（jì）的大黑斑长在哪里？",
      choices: ["尾鳍尖上", "鳃盖后方"], correct: "鳃盖后方",
      explanation: "从眼睛往鱼尾方向看，鳃盖后面的大黑斑是认出它的线索。",
    },
  },
  silverpomfret: {
    name: "银鲳", habitat: "海水", home: "中国沿海的浅海",
    feature: "银白色的身体很扁，嘴很小，没有腹鳍",
    diet: "小型甲壳动物和水母", feeding: "捕食小动物",
    scientific: "Pampus argenteus",
    source: "https://www.qdio.cas.cn/2019Ver/News/kyjz/202403/t20240306_7013698.html",
    quiz: {
      question: "银鲳身上缺少哪一对鳍？",
      choices: ["腹鳍", "胸鳍"], correct: "腹鳍",
      explanation: "银鲳的鳃盖后方可以看到胸鳍，腹部前段没有成对的腹鳍。",
    },
  },
  yellowcroaker: {
    name: "小黄鱼", habitat: "海水", home: "渤海、黄海、东海的近底层",
    feature: "背部灰褐，腹侧金黄，尾柄短而宽",
    diet: "小虾等甲壳动物，也吃小鱼", feeding: "捕食小鱼",
    scientific: "Larimichthys polyactis",
    source: "https://bwg.shou.edu.cn/2020/0709/c15622a272713/page.htm",
    quiz: {
      question: "白天，小黄鱼群常在海里的哪一层活动？",
      choices: ["贴近海面", "靠近海底"], correct: "靠近海底",
      explanation: "小黄鱼白天多待在近底层，到了黄昏，鱼群会往上游。",
    },
  },
  blackporgy: {
    name: "黑棘鲷", habitat: "河口与海水", home: "中国沿海的岩礁、内湾和河口",
    feature: "灰黑色的鱼身带银光，背鳍前段有硬棘",
    diet: "牡蛎、小蟹、藻类等", feeding: "杂食",
    scientific: "Acanthopagrus schlegelii",
    source: "https://stxb.ijournals.cn/stxb/article/html/stxb201911022308",
    quiz: {
      question: "想观察觅食的黑棘鲷，哪个地方更合适？",
      choices: ["近岸岩礁", "干燥的沙滩"], correct: "近岸岩礁",
      explanation: "黑棘鲷常在近岸岩礁附近活动，岩礁上的牡蛎和藻类都可能成为它的食物。",
    },
  },
  spanishmackerel: {
    name: "蓝点马鲛", habitat: "海水", home: "渤海、黄海、东海等近海的中上层",
    feature: "身体细长，银亮的鱼身上散布着深色小圆斑",
    diet: "常追捕鳀鱼等小鱼", feeding: "捕食小鱼",
    scientific: "Scomberomorus niphonius",
    source: "https://www.qmcs.org.cn/uploads/pdf/20240405/efb9cef0b868762f8d67e756b852d216.pdf#page=5",
    quiz: {
      question: "蓝点马鲛身侧最容易认出的花纹是什么？",
      choices: ["从头到尾的一条白线", "一排排深色小圆斑"], correct: "一排排深色小圆斑",
      explanation: "细长的银色鱼身上散布着许多蓝黑色斑点，这也是它名字里“蓝点”的由来。",
    },
  },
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
