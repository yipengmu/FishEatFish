export type Collection = "中国水域" | "远洋伙伴" | "史前海洋";

type Partner = {
  id: string;
  name: string;
  collection: Collection;
  title: string;
  group: string;
  fact: string;
  observation: string;
  question: string;
  answer: string;
  other: string;
  source: { title: string; url: string }[];
  skill: string;
  icon: string;
  cooldown: number;
  duration: number;
  effect: string;
};

export const partners = [
  {
    id: "sturgeon", name: "中华鲟", collection: "中国水域", title: "长江与近海", group: "硬骨鱼",
    fact: "中华鲟会从海里游回长江繁殖。沿着它的身体看，骨板像一颗颗凸起的铆钉，从头后一直排向尾部。",
    observation: "先找尖尖的吻，再看尾鳍，上面的一叶比下面的一叶长。",
    question: "中华鲟身侧一排排凸起的是什么？", answer: "骨板", other: "牙齿",
    source: [{ title: "农业农村部 · 鲟鱼辨识手册", url: "https://cjyzbgs.moa.gov.cn/tzgg/201904/P020190428519317079229.pdf" }, { title: "农业农村部渔业渔政管理局 · 中华鲟的江海旅程", url: "https://yyj.moa.gov.cn/zyhb/201904/t20190428_6252926.htm" }],
    skill: "溯江疾游", icon: "➤", cooldown: 6, duration: 1200, effect: "沿前进方向加速游动，途中可以转向。",
  },
  {
    id: "alligator", name: "扬子鳄", collection: "中国水域", title: "浙江长兴 · 淡水湿地", group: "爬行动物",
    fact: "浙江长兴有扬子鳄保护区。它用肺呼吸，浮在水面时，眼睛和鼻孔可以先露出水面。",
    observation: "沿着扁宽的短吻向后看，背上有凸起的甲片，身体两侧伸出短短的腿。",
    question: "扬子鳄靠什么呼吸？", answer: "肺", other: "鳃",
    source: [{ title: "生态学报 · 扬子鳄的分布与栖息地", url: "https://stxb.ijournals.cn/stxb/article/html/stxb202206281842" }, { title: "安徽南陵 · 扬子鳄观察记录", url: "https://www.spp.gov.cn/spp/cjbh/202405/t20240520_654855.shtml" }],
    skill: "静水潜伏", icon: "≋", cooldown: 8, duration: 2200, effect: "潜伏 2.2 秒，危险的鱼会停止追击，碰到它们也能安全通过。",
  },
  {
    id: "croaker", name: "大黄鱼", collection: "中国水域", title: "浙江舟山 · 东海", group: "硬骨鱼",
    fact: "舟山海域有大黄鱼。它能用肌肉带动体内的鳔振动，发出声音。鳔读作“biào”。",
    observation: "找找鳃盖后面的金色鱼身，再沿着背部看看长长的背鳍。",
    question: "大黄鱼发声时，体内什么器官会振动？", answer: "鳔", other: "鱼眼",
    source: [{ title: "浙江大学 · 鱼鳔是用来干嘛的？", url: "https://evolution.zju.edu.cn/science/detail10.html" }],
    skill: "鱼鳔传声", icon: "♫", cooldown: 6, duration: 0, effect: "发出一圈声波，推开附近的鱼，也会显示陌生鱼的等级。",
  },
  {
    id: "sucker", name: "胭脂鱼", collection: "中国水域", title: "长江水系 · 幼鱼", group: "硬骨鱼",
    fact: "胭脂鱼是中国特有的淡水鱼。幼鱼身侧有三条深色宽带，背鳍又高又尖，像一面小帆。",
    observation: "试着用手指从头数到尾，找出三条宽带。图里画的是幼鱼，成年后的体形和花纹会变化。",
    question: "幼年胭脂鱼背上像小帆的部分是什么？", answer: "背鳍", other: "胸鳍",
    source: [{ title: "四川省农业科学院 · 胭脂鱼", url: "https://sc.agriir.cn/resources/detail/1/7E6572BE-D222-4BE5-90A8-8C823460B0DE.html?projectId=406208b2-2997-11e7-b5f5-3440b5b17484" }, { title: "靖江长江段 · 胭脂鱼幼鱼观察", url: "https://wap.jingjiang.gov.cn/jrjj/art/2017/art_620ced9c5a2f44edbb4e4fb7a7db0285.html" }],
    skill: "河床寻虾", icon: "⌖", cooldown: 6, duration: 4500, effect: "发现三只小虾，游近就能收集。",
  },
  {
    id: "hairtail", name: "带鱼", collection: "中国水域", title: "浙江舟山 · 东海", group: "硬骨鱼",
    fact: "带鱼是舟山传统渔产之一。它的身体又长又扁，闪着银光，背鳍从头后沿着背部延伸。",
    observation: "沿着银亮的侧面找到尾尖，看看它怎样从宽宽的鱼身逐渐变细。",
    question: "哪种形状最像带鱼的身体？", answer: "长而扁的丝带", other: "鼓鼓的小圆球",
    source: [{ title: "中央研究院鱼类资料库 · 带鱼科", url: "https://fishdb.sinica.edu.tw/e_books/fishshell2011pic.php?id=422" }],
    skill: "银带突袭", icon: "↝", cooldown: 10, duration: 0, effect: "快速出击，清除画面内比自己等级低的鱼。",
  },
  {
    id: "minnow", name: "唐鱼", collection: "中国水域", title: "广东广州 · 白云山溪流", group: "硬骨鱼",
    fact: "白云山唐鱼是华南的小型淡水鱼。观察细长的身体，眼后有一条亮线，一直伸向尾巴。",
    observation: "顺着侧面的亮线看向尾柄，再找找尾鳍上的红色。",
    question: "白云山唐鱼的家是哪种水域？", answer: "淡水溪流", other: "远洋深海",
    source: [{ title: "信阳农林学院 · 认识唐鱼属", url: "https://www.xyafu.edu.cn/scxy/info/1074/3226.htm" }, { title: "生物多样性 · 广州附近的唐鱼野生种群", url: "https://www.biodiversity-science.net/article/2020/1005-0094/1005-0094-28-4-474.shtml" }],
    skill: "溪流拾食", icon: "⋈", cooldown: 6, duration: 3000, effect: "连续收集前方的小虾，转身可以改变收集方向。",
  },
  {
    id: "orca", name: "虎鲸", collection: "远洋伙伴", title: "世界海洋 · 黄海有观测记录", group: "哺乳动物",
    fact: "虎鲸也叫逆戟鲸，生活在世界多处海域。2025 年，调查人员在大连长山群岛附近拍到了三头虎鲸。",
    observation: "先找黑背白腹，再找眼睛后方的白斑。群体成员会用叫声互相联系。",
    question: "我国哪里有拍到虎鲸群的记录？", answer: "大连长山群岛", other: "广州白云山溪流",
    source: [{ title: "央视新闻 · 长山群岛虎鲸观测记录", url: "https://news.cri.cn/20250630/a2e17193-ab62-bd00-4ce0-b199a7903072.html" }, {title:"NOAA Fisheries · 虎鲸", url:"https://www.fisheries.noaa.gov/species/killer-whale"}],
    skill: "幻影冲击", icon: "✦", cooldown: 8, duration: 1500, effect: "六只虎鲸幻影分三波向前冲锋，撞到鱼就直接击倒，即使对方等级更高。冲锋期间，虎鲸免受鱼的攻击。",
  },
  {
    id: "whitetip", name: "远洋白鳍鲨", collection: "远洋伙伴", title: "热带和亚热带 · 远洋表层", group: "软骨鱼",
    fact: "它常在远海的上层水域巡游，两侧的胸鳍又长又宽，圆圆的鳍尖有醒目的白色。",
    observation: "从鱼身向两侧找出一对长胸鳍，再看看白色集中在哪一端。",
    question: "它的长胸鳍末端是什么颜色？", answer: "白色", other: "红色",
    source: [{title:"NOAA Fisheries · 远洋白鳍鲨", url:"https://www.fisheries.noaa.gov/species/oceanic-whitetip-shark"}],
    skill: "逆流巡游", icon: "≈", cooldown: 7, duration: 3500, effect: "展开胸鳍，稳定穿过会将你向后推的急流。",
  },
  {
    id: "humpback", name: "座头鲸", collection: "远洋伙伴", title: "开阔海洋", group: "哺乳动物",
    fact: "座头鲸用肺呼吸，需要定期浮到海面换气。它的胸鳍特别长。",
    observation: "先找到身体两侧的长胸鳍，再看头顶。鲸用头顶的呼吸孔换气。",
    question: "座头鲸要游到哪里换气？", answer: "水面", other: "海床",
    source: [{title:"NOAA Fisheries · 座头鲸", url:"https://www.fisheries.noaa.gov/species/humpback-whale"}],
    skill: "撞鱼", icon: "✦", cooldown: 8, duration: 800, effect: "沿朝向快速冲刺 0.8 秒，撞开前方碰到的鱼。",
  },
  {
    id: "mosasaur", name: "沧龙", collection: "史前海洋", title: "晚白垩世 · 化石复原", group: "史前爬行动物",
    fact: "沧龙生活在晚白垩世的海洋，四肢像桨。科学家从化石上的骨骼和软组织印痕研究它们怎样游泳。",
    observation: "找一找四肢变成的桨状肢。它的形象来自对化石的研究，身上的颜色是复原想象。",
    question: "科学家用什么研究已经灭绝的沧龙？", answer: "化石", other: "今天的鲸群",
    source: [{title:"Nature Communications · 沧龙类软组织化石", url:"https://www.nature.com/articles/ncomms3423"}],
    skill: "摆尾破障", icon: "↝", cooldown: 5, duration: 0, effect: "扫开附近的碎石，收集藏在里面的化石。",
  },
] as const satisfies readonly Partner[];

export type PlayerFishId = typeof partners[number]["id"];
