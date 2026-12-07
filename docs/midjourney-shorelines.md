# 鱼跃出水面的 Midjourney 岸景

游戏按地图水域加载 `public/shorelines` 中的 WebP 横幅。目录里的六张图是用于验证构图的手绘插画。每张图的城市和地标文字由游戏叠加。

## 共用提示词

在 [Midjourney Create](https://www.midjourney.com/imagine) 中，将共用段落、下表的一条场景描述和参数依次拼成一条提示词。

> Very wide horizontal background strip for an elementary-school ocean exploration game, seen from just above water level. Bright Chinese children's geography picture book, hand-painted matte gouache, broad rounded forms, softly layered hills, jade-blue water, warm cream shore, coral accents, puffy ivory clouds, clean silhouettes. Keep the top edge light sky blue. Place recognizable landmarks between 55% and 81% of the image height. Reserve the bottom 15% for calm flat water with only a few soft ripples, so the game can overlay city labels above the waterline. Make the strip readable at a glance on a phone. The scenery reaches both side edges. No underwater view, foreground characters or interface.

参数放在每条提示词结尾。 [Midjourney 宽高比说明](https://docs.midjourney.com/hc/en-us/articles/31894244298125-Aspect-Ratio)

```text
--ar 6:1 --no text, letters, numbers, signs, logos, watermark, border
```

## 六张图的场景描述

| 水域与文件 | 加入共用提示词的场景描述 |
| --- | --- |
| 东海 `east.webp` | A stylized panorama of the Zhejiang coast, composed as two recognizable landmarks in a continuous picture-book scene. On the left, Ningbo's Beilun container terminal, with broad portal cranes, colorful stacked shipping containers and a cargo ship. On the right, the Zhoushan Archipelago, with several layers of green rocky islands, small white island houses and the black-and-white Huaniao Lighthouse near the center of the right half. Keep an open water gap between the two landmarks. |
| 浙江水域 `zhejiang.webp` | The Sanjiangkou riverfront in Ningbo, Zhejiang, seen from water level where rivers meet. Make Ling Bridge's broad pale steel arch the central silhouette. Add trees and cream Jiangnan waterfront houses with dark tiled roofs on the two sides, and a small boat on a quiet broad river. |
| 渤海 `bohai.webp` | Laolongtou at Shanhaiguan, Qinhuangdao, on the Bohai coast. Let the Great Wall's stone battlements step down to a low rocky headland and extend toward the sea. Show a small traditional Chinese tower above the wall, warm beige masonry, low green hills and a little beach. |
| 黄海 `yellow.webp` | Qingdao Bay on the Yellow Sea. A long low pier extends from a tree-lined shore to Huilan Pavilion, the distinctive two-level Chinese pavilion with octagonal roofs at the end of Zhanqiao Pier. Add small terracotta rooftops along the coast and a low island in the distance. |
| 南海 `south.webp` | Sanya Bay on the South China Sea, Hainan. Show a warm tropical coastline, round green hills and coconut palms on the left, and the cluster of curved sail-shaped buildings on Phoenix Island on the right. Use luminous turquoise shallows. |
| 珠江 `pearl.webp` | The Pearl River waterfront of Guangzhou. Give Canton Tower a clearly pinched waist, slender lattice silhouette, and fine antenna. Set it above a green riverside park, a gentle pedestrian footbridge and distant pastel city buildings. |

## 导入游戏

导出约 1800 × 300 的 WebP，沿用对应文件名覆盖插画。保留清晰的建筑轮廓和底部留白。东海的两组地标分别位于画幅的左右四分之一处，与游戏的地名对齐。替换后从地图进入对应水域，向上游到水面，在竖屏和横屏下检查能否在鱼跃出的约一秒内认出城市和地标。

参考 [宁波舟山港航道与锚地专项规划](https://zjjcmspublic.oss-cn-hangzhou-zwynet-d01-a.internet.cloud.zj.gov.cn/jcms_files/jcms1/web3134/site/attach/0/d2e7ce0c624d4dc7a438b295d556e459.pdf)、[舟山海事局](https://www.zj.msa.gov.cn/ZS/zsmsa/dwjj_562/202608/t20260820_16729.html)、[河北省文化和旅游厅](https://whly.hebei.gov.cn/c/2024-07-08/577319.html)、[青岛政务网](https://www.qingdao.gov.cn/yfqd/qdwl/cjfw/wyqhb/202009/t20200902_518755.shtml)、[三亚市人民政府](https://www.sanya.gov.cn/sanyasite/sjsy/202308/b26521a2c78247ffba51e2186dadb0fe.shtml)和[广州市文化广电旅游局](https://wglj.gz.gov.cn/ztmb/gzhyn/ajjq/4a/content/post_8928935.html)。
