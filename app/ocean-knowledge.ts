import { partners, type PlayerFishId } from "./partners";

import { localFish, isLocalFish, type SpeciesId } from "./fish-archive";

export type KnowledgeCard = {
  id: string;
  region: string;
  theme: "江海相连" | "东海鱼类" | "湿地生命" | "水域伙伴";
  title: string;
  intro: string;
  imageAlt: string;
  specimen?: SpeciesId;
  observation: string;
  steps: { title: string; text: string }[];
  links: { id: string; relation: string }[];
  question: string;
  choices: string[];
  correct: string;
  explanation: string;
  source: { title: string; url: string }[];
};

const localCards: KnowledgeCard[] = [
  {
    id: "river", region: "杭州 · 钱塘江—杭州湾", theme: "江海相连",
    title: "从家门口的江，走向东海",
    intro: "杭州的孩子认识的钱塘江，向东流入杭州湾。杭州湾向外连着东海，江水与海水在河口相遇。",
    imageAlt: "钱塘江从绿色河岸间流向宽阔海湾的想象插画",
    observation: "沿着图中的水道看一看，河道到海湾是不是越来越宽？",
    steps: [
      { title: "一条江连着一片海", text: "钱塘江经过杭州，继续向杭州湾流去。我们生活的城市，也和海洋有着水的联系。" },
      { title: "河口会涨潮、退潮", text: "这里既有向下游流的江水，也会受到海洋潮汐的影响。涨潮时，潮水能向河道里推进。" },
    ],
    links: [{ id: "tide", relation: "河口的潮水会形成" }, { id: "mudflat", relation: "潮起潮落露出" }, { id: "fishery", relation: "沿海继续探索" }],
    question: "从杭州沿钱塘江向下游走，先会走向哪里？",
    choices: ["杭州湾", "青藏高原"], correct: "杭州湾",
    explanation: "钱塘江向杭州湾流去，杭州湾再与东海相连。河流、河口和海洋组成了一条连续的水路。",
    source: [{ title: "杭州市滨江区志 · 钱塘江与涌潮", url: "https://www.hhtz.gov.cn/attach/0/5434a3787bf34770b76fed0fbbcbb2af.pdf" }],
  },
  {
    id: "tide", region: "杭州湾 · 钱塘江口", theme: "江海相连",
    title: "钱塘江的潮水，为什么这么壮观？",
    intro: "海水会有规律地涨落，这叫潮汐。钱塘江口的特殊形状，让涌进来的潮水形成壮观的涌潮。",
    imageAlt: "钱塘江白色潮头在泥沙色河道间推进的示意插画",
    observation: "找找图中的白色潮头。它是一道向河道里推进的水波。",
    steps: [
      { title: "海水有自己的节奏", text: "月球和太阳的引潮作用，会让海水周期性地涨落。潮汐的力量能够传到钱塘江口。" },
      { title: "宽海湾连着窄河道", text: "杭州湾像个外宽内窄的喇叭口。潮水向内推进时，河道收窄、水深变化，共同帮助形成涌潮。" },
    ],
    links: [{ id: "river", relation: "发生在这条水路" }, { id: "mudflat", relation: "退潮后可以看见" }],
    question: "杭州湾哪一种形状，有利于涌潮形成？",
    choices: ["外宽内窄的喇叭口", "两边一样宽的水管"], correct: "外宽内窄的喇叭口",
    explanation: "外宽内窄的河口和变化的河床，会改变潮波。天体引潮作用、风和江水等因素也会影响潮势。",
    source: [{ title: "杭州市政府英文网 · 钱塘江涌潮科普", url: "https://www.ehangzhou.gov.cn/2022-08/31/c_281495_2.htm" }],
  },
  {
    id: "fishery", region: "浙江 · 舟山海域", theme: "江海相连",
    title: "舟山的鱼，为什么这么丰富？",
    intro: "浙江舟山的岛屿周围，生活着许多海洋生物。水里的小生命，和成群的鱼有着密切联系。",
    imageAlt: "舟山海岛与水下鱼群、虾和浮游生物的想象剖面插画",
    observation: "先看小小的浮游生物，再看鱼群。试着找出一条食物联系。",
    steps: [
      { title: "从很小的生命开始", text: "河流带来的营养物质，为浮游植物生长提供条件。浮游生物也是许多海洋动物的重要食物。" },
      { title: "鱼也需要合适的家", text: "舟山海域是大小黄鱼、带鱼、乌贼等动物繁殖、寻找食物和迁移途中会经过的地方。保护海洋自然保护地，也是在保护它们的家。" },
    ],
    links: [{ id: "croaker", relation: "这里生活着" }, { id: "hairtail", relation: "这里也能遇见" }, { id: "river", relation: "河流与沿海相连" }],
    question: "鱼类丰富的海域，为什么也需要保护小小的浮游生物？",
    choices: ["它们是食物联系中的一部分", "所有鱼都只吃石头"], correct: "它们是食物联系中的一部分",
    explanation: "海洋里许多动物通过食物相互联系。保护小生命和栖息地，也能帮助维持更大的生态系统。",
    source: [
      { title: "生态环境部 · 浙江舟山海洋自然保护地", url: "https://www.mee.gov.cn/ywgz/zrstbh/swdyxbh/202212/t20221215_1007978.shtml" },
      { title: "浙江省地方志 · 舟山海洋化学", url: "https://zjjcmspublic.oss-cn-hangzhou-zwynet-d01-a.internet.cloud.zj.gov.cn/jcms_files/jcms1/web2476/site/attach/0/1-2jzzh-2/舟山市志（1989—2005）上卷.pdf" },
    ],
  },
  {
    id: "croaker", region: "浙江沿海 · 东海", theme: "东海鱼类",
    title: "认识金灿灿的大黄鱼",
    intro: "大黄鱼是我国东南沿海有代表性的海洋鱼类。舟山的传统渔业记录里，也能找到它的名字。",
    imageAlt: "金黄色的大黄鱼在蓝绿色海水中游动的科普插画",
    observation: "找找它的金黄体色和背部的鱼鳍。自然中的颜色会随光线和状态变化。",
    steps: [
      { title: "它会在海里迁移", text: "大黄鱼会随生活需要，在繁殖、寻找食物和过冬的海域之间迁移。科学家把这种有规律的迁移叫作洄游。" },
      { title: "科学家怎样跟踪它", text: "研究人员会调查大黄鱼的生活海域，也会研究它身体里的耳石。耳石里的元素信息，能帮助了解它经历过的水环境。" },
    ],
    links: [{ id: "fishery", relation: "看看它生活的海域" }, { id: "hairtail", relation: "比较另一种东海鱼" }],
    question: "鱼随繁殖、觅食或过冬需要进行的规律性迁移，叫什么？",
    choices: ["洄游", "冬眠"], correct: "洄游",
    explanation: "洄游是鱼在不同生活海域之间进行的有规律的迁移。大黄鱼的产卵场、索饵场和越冬场，就是研究者关心的地方。",
    source: [{ title: "农业农村部门转载 · 大黄鱼再生记", url: "https://nyncw.cq.gov.cn/zwxx_161/ywxx/202203/t20220325_10549376_wap.html" }],
  },
  {
    id: "hairtail", region: "浙江 · 舟山渔场", theme: "东海鱼类",
    title: "银亮的带鱼，像一条长丝带",
    intro: "带鱼是舟山传统渔产之一。它长长的身体和银亮的外表，很适合拿来练习观察鱼的外形。",
    imageAlt: "一条银色带鱼弯曲长而侧扁的身体游动的科普插画",
    observation: "把它和大黄鱼的图放在脑海里比较。谁的身体更细长？谁更像一条丝带？",
    steps: [
      { title: "先认轮廓，再认名字", text: "图里的带鱼身体又长又扁，背鳍沿背部延伸。仔细观察轮廓，可以帮助我们区分海里的不同动物。" },
      { title: "读懂家乡的渔业记录", text: "大黄鱼、小黄鱼、带鱼和墨鱼，是舟山历史上常提到的四种传统渔产。认识它们，也是在了解家乡与海洋的联系。" },
    ],
    links: [{ id: "croaker", relation: "对比身体轮廓" }, { id: "fishery", relation: "回到它们的海洋家园" }],
    question: "观察带鱼的外形，哪个描述更合适？",
    choices: ["身体细长，像一条丝带", "身体圆鼓鼓，像一个球"], correct: "身体细长，像一条丝带",
    explanation: "带鱼有细长、侧扁的身体。比较轮廓、鱼鳍和颜色，是认识鱼类的好方法。",
    source: [{ title: "中央研究院鱼类资料库 · 带鱼科形态", url: "https://fishdb.sinica.edu.tw/e_books/fishshell2011pic.php?id=422" }, { title: "浙江省地方志 · 定海传统渔产", url: "https://dfz.zj.gov.cn/zlyz/ossfs/h5/ZS-Z-330902-2007-001-0101/files/basic-html/page418.html" }],
  },
  {
    id: "mudflat", region: "浙江沿海 · 河口滩涂", theme: "湿地生命",
    title: "退潮以后，泥滩也有小居民",
    intro: "潮水退下去，泥滩露出来。弹涂鱼、小蟹等动物在这里生活，湿地里藏着许多值得观察的生命。",
    imageAlt: "退潮后，弹涂鱼用胸鳍撑在河口泥滩上，旁边有小蟹的插画",
    observation: "看看弹涂鱼凸起的眼睛，再找找撑在身体两侧的胸鳍。",
    steps: [
      { title: "会在泥滩活动的鱼", text: "弹涂鱼常生活在沿海、河口的潮间带滩涂。发达的胸鳍能帮助它在泥滩上支撑身体、爬行和活动。" },
      { title: "涨潮、退潮改变家园", text: "潮间带会轮流被潮水淹没和露出水面。生活在这里的动物，各有适应环境的本领。" },
    ],
    links: [{ id: "tide", relation: "谁让泥滩时隐时现" }, { id: "river", relation: "河口在哪里" }],
    question: "弹涂鱼在泥滩上活动时，哪一对鱼鳍能帮助支撑身体？",
    choices: ["胸鳍", "背鳍"], correct: "胸鳍",
    explanation: "它发达的胸鳍能帮忙支撑身体并在泥滩上活动。不同的鱼鳍有不同的作用。",
    source: [
      { title: "国家林草局 · 滩涂上的弹涂鱼", url: "https://www.forestry.gov.cn/c/www/kpsp/678004.jhtml" },
      { title: "浙江省地方志 · 龙港滩涂与大弹涂鱼", url: "https://dfz.zj.gov.cn/zlyz/ossfs/h5/ZS-Z-330383-2009-001-0101/files/basic-html/page424.html" },
    ],
  },
];

const relatedCards: Record<PlayerFishId, string> = {
  sturgeon: "river", alligator: "mudflat", croaker: "fishery", sucker: "sturgeon",
  hairtail: "fishery", minnow: "sucker", orca: "humpback", whitetip: "orca",
  humpback: "whitetip", mosasaur: "alligator",
};

// The player, quiz and species article share one observation and its sources.
export const oceanKnowledge: KnowledgeCard[] = [...localCards];
for (const partner of partners) {
  const existing = localCards.find(card => card.id === partner.id);
  if (existing) {
    const index = oceanKnowledge.indexOf(existing);
    oceanKnowledge[index] = {
      ...existing,
      specimen: partner.id,
      steps: [...existing.steps, { title: "伙伴观察", text: partner.fact }],
      source: [...new Map([...existing.source, ...partner.source].map(s => [s.url, s])).values()],
    };
    continue;
  }
  oceanKnowledge.push({
    id: partner.id, theme: "水域伙伴", region: partner.title,
    title: partner.name, intro: partner.fact, specimen: partner.id,
    imageAlt: `${partner.name}的侧面复原图，${partner.group}`,
    observation: partner.observation, steps: [],
    links: [{ id: relatedCards[partner.id], relation: "延伸观察" }],
    question: partner.question, choices: [partner.answer, partner.other], correct: partner.answer,
    explanation: partner.fact, source: [...partner.source],
  });
}

for (const id of Object.keys(localFish).filter(isLocalFish)) {
  const fish = localFish[id];
  const quiz = "quiz" in fish ? fish.quiz : {
    question: `${fish.name}在哪里生活？`,
    choices: [fish.home, fish.habitat === "淡水" ? "深海" : "高山溪流"],
    correct: fish.home, explanation: `${fish.name}生活在${fish.home}。`,
  };
  const related = id === "yellowcroaker" ? "croaker" : id === "commoncarp" ? "crucian" :
    fish.habitat === "淡水" ? "river" : "fishery";
  oceanKnowledge.push({
    id, specimen: id, theme: "水域伙伴", region: fish.home,
    title: fish.name, intro: `${fish.habitat} · ${fish.scientific}`,
    imageAlt: `${fish.name}的侧面示意`, observation: fish.feature,
    steps: [{ title: "吃什么", text: fish.diet }],
    links: [{ id: related, relation: "延伸观察" }],
    ...quiz, choices: [...quiz.choices],
    source: [{ title: "物种与食性资料", url: fish.source }],
  });
}
