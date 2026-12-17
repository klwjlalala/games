# 风车港美术设定

[世界观与五个区域](./WORLD_AND_MAPS.md) · [世界运行规则](./WINDMILL_HARBOR_WORLD_DESIGN_V1.md)

风车港的画面由海风、劳作和反复修补形成。近处看得到磨白的手柄、缝过的帆布和沾粉的围裙，远处看得到石拱、风车、灯塔的轮廓。人物与道具使用清晰轮廓和轻线稿，场景以手绘色块和空气透视拉开层次。地面和门口留足净空，让正在走路和工作的人容易读清。

| 色组 | 色值 | 用途 |
|---|---|---|
| 石灰墙与工作布 | `#E7D9BD` · `#B7A98C` | 墙面、帆布、麦粉围裙，作为大面积的明部。 |
| 海与雾 | `#446D77` · `#C8D8DB` | 近海、旧港背光处、远海低雾和雨后反光。 |
| 烧瓦与旧皮革 | `#A95F47` · `#57443B` | 镇屋屋顶、工具带、落灰的柜台木料。 |
| 苔绿与麦金 | `#75856A` · `#C5A558` | 草药坡地、麦田、工作衣局部点色。 |
| 生活暖光与药草亮点 | `#E4AE60` · `#83C6CF` | 旅馆窗口、灯塔灯室与少量风铃草微光。 |

风向以旗帜、渔网、风帆和草头共同提示。露天布料有日晒褪色和盐痕，店内木料的亮处来自反复擦拭。银白雾墙留在外海天际线。进入湾内的海雾用中近景层次变浅、远处地标轮廓变弱来表达。阴天减弱硬影，雨天增加潮湿反光，风大的时候让布面和小植被表现得更明显。室内以窗光、门口漫射光和灯火对应室外天气。

## 人物

[六名居民概念立绘](../assets/concept/residents-concept.png)，从左到右为玛拉、加里克、巴顿、芬恩、奥林、妮娅。ASTRA、莉娜、霍恩采用现有视觉设定，服装调整以能够从原立绘和行走素材辨认出同一个人为准。 [ASTRA](../assets/character/portrait_astra.webp) · [莉娜](../assets/entities/npc_herbalist.webp) · [霍恩](../assets/entities/npc_merchant.webp)

| 人物 | 轮廓与服装 | 随身物与识别动作 |
|---|---|---|
| ASTRA | 青年旅人，短棕发、蓝斗篷、短靴；浅色上衣和棕色背带。 | 木杖、剑鞘、背后的卷毯。低头辨认线索时会把斗篷让开。 |
| 莉娜 | 草帽截出清楚帽檐，外层青绿围裙，浅布袖，皮药袋。 | 带风铃草的藤篮。采药时拨开叶片，用另一只手托篮。 |
| 霍恩 | 直身工装，浅布衬衣、旧皮马甲、布围裙；掌柜的肩背挺直。 | 卷起的货单、秤盘、笔。清点时在摊位桌沿展开货单。 |
| 玛拉 | 圆肩、低发髻、莓红围裙和宽裙摆；厚衣料耐洗。 | 腰间铁钥匙、擦碗布、陶碗。端盘和擦碗的动作要区别于招呼客人。 |
| 加里克 | 厚肩、短发短胡须、深色硬皮围裙，赭红袖子卷到肘部。 | 钳、锤、磨旧的工具卷。敲锤配合压钳，搬运时改用双手托料。 |
| 巴顿 | 清瘦略驼背，灰蓝油布长外套，针织帽与白短胡。 | 潮汐簿和黄铜观察镜。在灯塔下记录时用手掌压住被风掀起的纸。 |
| 芬恩 | 窄身、重心略前，青蓝短帆布外套，条纹里衣，赭黄领巾。 | 短绳圈和防水靴。收笼和交货分别表现拉绳与托住装鱼的器具。 |
| 奥林 | 高而瘦，白发后梳，浅麦色围裙，胸前和手臂留面粉痕。 | 面粉袋和布带。放下小麦前先看料斗，翻袋时用肩配合重量。 |
| 妮娅 | 八名居民中最矮，双辫、短藏红花色毛斗篷和耐磨短靴。 | 细牧杖。巡视时脚步轻快，站定后用空着的手示意羊群方向。 |

正式出图按工作需求制作全身定稿、半身对话立绘和动作图集。概念稿的皮革磨损和织物纹理宜在游戏尺寸下简化到与现有三名角色一致。行走图集复用现有五个源方向，侧向镜像前检查围裙系带、工具握手和胸前配件是否穿帮。通用动作先做待机、行走和交谈，生产链优先做采集、搬运、操作工位。脚底锚点对齐后再检查对话裁切和近远缩放。状态明确时才显示手持货物，空载步行动作手中留空。

## 全镇地图

[全镇手绘底图](../assets/maps/windmill-harbor.webp)按游戏五个区域的真实拓扑绘制。双石拱在西岸，石井广场居中，北坡由旅馆街通向老磨坊，旧港灯塔和仓库位于东岸。底图由内置 ImageGen 生成并以 1586 × 992 的 WebP 接入游戏。地名、当前位置、六条道路和所选路线由运行时叠加，可随地图宽度缩放。各区域的街景须延续总图中的地标外形和材料。

## 场景

[三个新街区构图](../assets/concept/districts-concept.png)，由上到下为旅馆与铁匠街、旧港、风车高地。风吟海岸和风车广场可用现有宽幅手绘底图做材质与机位参照。 [风吟海岸底图](../assets/scenes/bg.webp) · [风车广场底图](../assets/scenes/bg_town.webp)

| 室外区域 | 构图、地标与取景 | 通行及前景层 |
|---|---|---|
| 风吟海岸 | 双石拱和低远海构成远景，草坡风铃草与浅滩形成冷暖交界。 | 草丛和围栏可拆为遮挡层。浅滩保留苏醒位置和沿岸去旧港的路。 |
| 风车广场 | 白墙赭瓦和霍恩的条纹雨棚形成围合。石井在开阔路旁，远处风车提示高地方向。 | 广场入口根据现有门路摆指向物。井、摊位顶和屋檐做独立遮挡。 |
| 旅馆与铁匠街 | 左侧旅馆有一扇暖窗和可辨的灯形招牌，右侧低烟囱、熏黑墙脚与木料标明铁匠铺。 | 门前留出携货通道。木料和铁矿补给箱靠边，主路可通广场和高地。 |
| 旧港 | 红顶渔屋与鱼市在左，仓库居中，灯塔居右，雾墙沿远海铺开。 | 装卸、过路、收笼使用可辨的码头边缘。网架靠水侧，鱼市门与仓库门各有可走到的位置。 |
| 风车高地 | 温室玻璃、金色麦带、白色老风车与远处羊坡递进，背后留海湾和观景台。 | 麦田分行留出工人路径，温室和磨坊门口各留站位。近景麦穗和矮墙拆成遮挡层。 |

[五个工作室内概念图](../assets/concept/interiors-concept.png)。上排从左到右为海风旅馆、铁匠铺、旧港鱼市，下排为风车磨坊、草药温室。

| 室内 | 主画面与有序工位 | 可单独出图的状态物 |
|---|---|---|
| 海风旅馆 | 左柜台、中间留言簿、右客床。蓝白布、磨亮木台面与暖灯。 | 柜台空盘与热餐、床铺、门外留灯。 |
| 铁匠铺 | 左锻炉、中铁砧、右维修台。工作区边缘有煤灰和灭火用沙。 | 熄炉与有火、铁砧、待修工具、维修卷。 |
| 旧港鱼市 | 左柜台、中央分拣、右冰鲜柜。冷光，湿壁与排水沟保留材质辨识。 | 空鱼筐与有货鱼筐、冰鲜柜盖、砧板、秤。 |
| 风车磨坊 | 左谷物料斗、中石磨、右面粉装袋台。屋梁与传动轴连接到风车。 | 料斗、磨盘停转与转动、面粉袋、备用工具。 |
| 草药温室 | 左育苗台、中间分盆台、右种植床。玻璃压低构件的对比，窗面留反光。 | 空床、幼苗、成株、采后床，另出浇水与瓶架。 |

正式场景按现有场景归一化坐标叠加测试。底图、靠前遮挡、循环活动物和天气层分开输出。地标站位与热点使用运行时锚点，确认门槛、垂直遮挡和地面落点一致后，再切换到最终图。概念板给出材质、镜头和布局参考。

## 道具与相邻业务状态

[九件物品概念图](../assets/concept/inventory-concept.png)。物品用一致的三分之四俯角和左上侧光。背包图标看外形，场景里再加数量与容器。袋、卷、瓶和金属件的层次分别靠缝线、束带、透明边缘和窄高光区分。

| ID | 视觉锚点 | 场景表现 |
|---|---|---|
| `windflower` | 现有蓝色铃形花和低亮发光。 | 草甸丛、莉娜手里的篮子、后续温室苗床。 |
| `windflower_potion` | 现有风铃草药水图标。用液体与瓶塞区分成品和空瓶。 | 台面药瓶与霍恩的摊位陈列。 |
| `fish_raw` | 银蓝细长鱼身与海青色背部。 | 渔笼和鱼筐用有货与空筐区分；冰鲜柜合盖期间用库存界面读取。 |
| `prepared_meal` | 赤陶低碗、金棕汤底、鱼肉碎块与香草。 | 柜台陈列随库存变化，刚出锅一小缕热气。 |
| `wheat_grain` | 暖黄束麦及少量麦粒。 | 采集时用束麦，装载时配布袋与料斗。 |
| `flour` | 洁白粉面露出卷起的袋口，袋身系灰蓝绳。 | 从装袋台转移到采购者手中，再放入旅馆存储。 |
| `iron_ore` | 不规则灰岩边缘带锈红色矿脉。 | 街边补给箱的满、空状态由实际采集控制。 |
| `iron_ingot` | 收窄长方锭与规则的冷灰棱线。 | 可在后续到货和炼制区使用，概念图按材质区分矿石与铁锭。 |
| `timber` | 切平的短木料，端面有清晰木纹。 | 满料堆、空料位和双手搬运。 |
| `repair_tools` | 赭棕卷包里的一把锤与铁钳。 | 来货时持卷包，磨坊备件入库后在工位边摆放。 |
| `glass_bottle` | 后续补给道具，浅青玻璃有透光肩线，空瓶口敞开。 | 批量进货以木隔箱表现，交付或上架跟随真实库存。 |

首批可落地的道具还包括渔笼、铁砧、料斗、旅馆灯和货箱。空、满、运行、停工等变化以世界状态控制。风贝可采用磨旧的黄铜、扇贝浅纹与边缘齿纹，交易时在界面读取数量。潮汐簿、货单、留言簿和漂流瓶承担叙事线索，任一可读内容都有明确写作者和日期。

## 游戏内素材进度

| 已接入 | 后续细化 |
|---|---|
| 五处室外与五处室内使用独立手绘底图，程序背景在图片加载失败时启用。 | 屋檐、栈桥、麦穗和室内家具可进一步拆分前景遮挡。 |
| 八名居民均有独立外观，手记和场景共用人物形象。 | 新增六人采用单幅透明角色图与朝向、移动反馈。莉娜、霍恩保留多方向帧图集。 |
| 十二种物品均有图标。新羊毛采用浅色卷毛与青绳。货物、背包、库存和部分工位按实际数量显示。 | 可进一步增加拿取、搬运、锻造和收笼的职业动画。 |

## 素材交付规格

| 类型 | 输出规格 | 场景与角色验收 |
|---|---|---|
| 概念稿 | PNG；人物并排、场景分镜、道具分格。 | 对照角色辨识、空间方向、道具与其业务用途。 |
| 角色与道具 | 正式透明 WebP。角色动作按现有帧图集约定输出脚底锚点；图标以实际背包显示尺寸检查。 | 检查透明边缘、转向、手持位置、轮廓清晰度及素材与物品 ID 对应。 |
| 场景与遮挡 | 宽幅底图按现有 1920 × 1080 场景参考尺寸制作，叠加层独立导出。 | 人物能到达门和工位，经过前景遮挡正确，关键交互在晴雨昼夜下可辨认。 |

人物、街区、室内与道具概念 PNG 用内置 ImageGen 生成，用于立绘、分层底图和图标生产。全镇地图已采用独立的游戏内底图。

## 概念图生成提示

<details>
<summary>residents-concept.png</summary>

```text
Use case: stylized-concept. Asset type: original full-body resident design lineup for production reference. Original concept art for WINDMILL HARBOR, a cozy 2.5D coastal game. Refined hand-painted animation development art, clean precise ink edges softly integrated into watercolor-gouache, warm weathered lime stone and sailcloth, fog-blue sea and dark teal, tactile honest materials. Restrained colors, readable shapes at game size, lived-in workwear and fixtures. Wide landscape, use full canvas, no captions, letters, numbers, brands, or watermarks.
Draw exactly six separate figures in one full-width row on an untextured warm off-white backdrop, every head and boot visible, shared floor line, subtle grounded shadows, equal visual attention, and no overlap. Distinct body and facial shapes, natural human anatomy, gentle three-quarter facing and legible clothing seams. Left to right, exactly:
1 Mara the middle-aged innkeeper, rounded silhouette, dark brown hair in low bun, raspberry-russet apron over cream blouse and broad muted olive skirt, iron keys at hip, wiping a ceramic bowl.
2 Garrick the broad stocky blacksmith, square face, short gray-streaked black beard, charcoal leather work apron, warm rust rolled sleeves, tool roll at hip and heavy boots.
3 Barton the lean elderly retired captain, hunched shoulders, long slate navy oilskin coat, greying eyebrows and short white beard, knitted cap, holding a small closed tide log and brass lens, sober watchful expression.
4 Finn the young adult fisher, wiry and forward-leaning, short tussled dark auburn hair, sea-teal cropped canvas jacket over striped cream undershirt, ochre scarf, waterproof boots and loop of fishing rope.
5 Orin the elderly miller, tall narrow shoulders, swept silver hair and short white chin beard, oat-colored dusty apron and pale olive work vest, holding a small sealed flour sack, upright thoughtful posture.
6 Nia the teenage shepherd girl, shortest silhouette, dark warm-brown braids, saffron short wool cape over green practical field jacket and short brown work boots, holding a slender crook. Prepared for wind, observant and lively.
Characters are ordinary coastal townspeople, no weapons, no headgear that hides faces, no repeated character faces, no oversized chibi proportions. Palette accents separated by character. This is a lineup, no portraits, panels, or extra figures.
```

</details>

<details>
<summary>districts-concept.png</summary>

```text
Use case: stylized-concept. Asset type: three outdoor scene composition concepts for a 2.5D game. Original concept art for WINDMILL HARBOR, a cozy 2.5D coastal game. Refined hand-painted animation development art, clean precise ink edges softly integrated into watercolor-gouache, warm weathered lime stone and sailcloth, fog-blue sea and dark teal, tactile honest materials. Restrained colors, readable shapes at game size, lived-in workwear and fixtures. Wide landscape, use full canvas, no captions, letters, numbers, brands, or watermarks.
A triptych of three equal-sized wide horizontal rectangular environment thumbnails stacked top to bottom, separated by thin cream gutters. Each one is an independent WIDE landscape, with eye-level mildly elevated fixed 2.5D camera, open paths in lower third at game walking height, distinct landmark silhouettes and a clear foreground-middle-distance composition. No cast in the scene. Keep a consistent late morning sun from upper left and harmonious materials across panels.
Top: INN & SMITH STREET. Limewashed maritime town houses with weathered terracotta tiles. Warm inn at the left with timber sign shaped as an unlettered lantern, one warm window, open rounded doorway. Low soot-stained blacksmith shop and chimney on the right, timber stack and ore crate near its wall. Broad stone street passes in front, a background uphill lane goes out of frame.
Middle: OLD PIER. Left small faded red-roof fisher cottage and simple roofed fish market, central salt-stained warehouse with dark timber doors. Clearly walkable wide wood boardwalk passes in front of them across the horizontal frame; small net rack by water and a crab pot toward its right end. Small modest stone lighthouse on right headland, distant silver fog bank low along ocean horizon. Cool ocean colors and weathered timber.
Bottom: WINDMILL HILL. Left low iron-and-glass herb greenhouse, central golden wheat strips breaking to leave an open worn path, right tall white eighty-year-old stone windmill with four canvas sails, and open grass sheep slope beyond toward far right. Small low stone overlook back center. Coastal hills and bay visible in distance. Foreground path must remain clear and extend to frame edges.
No graphic layout ornaments, no modern architecture, no isometric view, no text. Functional paths and doors should be readable.
```

</details>

<details>
<summary>inventory-concept.png</summary>

```text
Use case: stylized-concept. Asset type: 2.5D inventory icon style sheet and object design references. Original concept art for WINDMILL HARBOR, a cozy 2.5D coastal game. Refined hand-painted animation development art, clean precise ink edges softly integrated into watercolor-gouache, warm weathered lime stone and sailcloth, fog-blue sea and dark teal, tactile honest materials. Restrained colors, readable shapes at game size, lived-in workwear and fixtures. Wide landscape, use full canvas, no captions, letters, numbers, brands, or watermarks.
Nine isolated hand-painted items in an exactly three-column by three-row uniform grid, centered with generous air in each cell, unruled warm off-white background, even scale and soft tiny contact shadows. Three-quarter top view, consistent upper-left lighting. Big readable silhouettes with small material details, ink edge, simple enough for 64 pixel icons. Match the exact item order.
Row 1 left to right: one whole fresh mackerel-like silver-blue fish with dark teal back; low terracotta bowl with golden fish stew, visible fish and herbs, very subtle steam; tidy tied bundle of warm straw-yellow wheat stalks.
Row 2 left to right: cream cloth bag of white flour with pale blue cord and lightly rolled open mouth; two irregular gray iron-ore rocks with warm rust veins; one flat clean dark gray cast iron ingot with bevelled trapezoidal corners.
Row 3 left to right: three short stacked squared honey-brown timber beams with visible end grain; open burgundy brown compact canvas repair-tools roll holding a short hammer and a small pair of iron pincers, easy clear silhouette; one small empty green-blue translucent fluted glass bottle with curved shoulders, no cap and no liquid, easy silhouette.
No letters, dividers, logos, badges, cards, props in the margins, or bonus objects. Seamless single neutral background. Crisp limits of each object, no crossing adjoining cells.
```

</details>

<details>
<summary>interiors-concept.png</summary>

```text
Use case: stylized-concept. Asset type: five working interiors, environment concept art for WINDMILL HARBOR, an original 2.5D coastal town game. Cohesive warm lime plaster, weathered structure, stone, terracotta, stained timber, faded sailcloth. Refined warm watercolor-gouache animation background art with precise light ink details. Matte painted light, no characters. Camera is fixed, slightly raised from player eye level, looking straight into each modest room from its entrance with the floor path clear along the bottom. Production workstations clearly identifiable. Think of a professional five-panel concept board with cream gutters, three equal panels across the upper row and two equal wider panels across the lower row. Exactly these five rooms, no lettering or text:
Top left: warm seaside inn, left wood reception counter with a pottery bowl, guest book on a center wall stand, simple guest bed with sea-blue quilt on right, worn terracotta floor.
Top middle: low smithy with ember-red stone forge recess left, center iron anvil on a worn block, right tool bench with canvas repair roll and tongs, stone flooring and open walkway across picture.
Top right: old fish market, left trading counter with balance scale, center simple wooden sorting table with empty trays, right wooden ice chest with short insulated lid. Cool reflected sea light, damp floor and room to reach all three fixtures.
Bottom left: interior of an eighty-year-old stone windmill, wooden grain hopper left, two horizontal circular millstones and overhead wooden gearing in the middle, flour sack bench right. A narrow shaft of daylight and chalk-tone dusty wall. Clear walking floor.
Bottom right: iron framed seaside greenhouse, small seedlings bench left, center potting table with clay pots, rows of mature low blue bell-flowered herbs on raised beds at right, safe chalk path along the front. Diffuse daylit glass, deeper olive volumes and little spots of cool blue flowers.
Unobstructed foot space, large structure shapes with fine wear accents, finite functional rooms, original artwork. No heroic framing, no characters or legible signage, no exotic machinery, no graphic overlays, no watermark.
```

</details>

<details>
<summary>windmill-harbor.webp</summary>

```text
Use case: stylized-concept. Asset type: functioning illustrated world-map backdrop for a 2.5D coastal town game called Windmill Harbor. Generate ONE continuous landscape cartographic painting, full bleed roughly 16:10, clearly viewed from a high oblique aerial angle as a single unified physical place. Delicate hand-painted gouache and watercolor with fine clean brown ink edges. Muted blue-green sea, pale warm stone, honey wheat, warm russet roof tiles, fern and sage vegetation. Soft sun, readable game map, clustered small landmarks, sparing details, good detail at 800px. Composition is deliberate and geographic, placing SMALL landmarks according to the x,y percentages measured from the top-left corner below. Land begins at upper edge, connected continuous green land spans most of image. Bay water fills the lowest 18-25 percent across image, with a curving shallow strip of ivory sand, sea foam and a few subtle ripple lines. Sea also curls up lower right beyond a small jetty. Fog is a fine silver tint only near the bottom-right open water. A hillslope rises inland near the top. Small weathered vineyards and wheat strips around rural areas. Keep coast open, no massive mountains, no island fragmentation, no border.
Five distinct playable clusters, approximate centers listed below. Scale each cluster like a miniature vignette about 12 percent of the whole canvas width. Each must be clearly recognizable WITHOUT words.
At (20%,71%): western WINDSONG COAST, two low ancient freestanding stone arches and a tiny blue wildflower meadow beside a curved shallow beach. Keep the arches on land.
At (49%,53%): the town CENTER, one miniature stone well in a recognizable cobbled plaza with a tiny terracotta-and-cream striped market canopy and a few small roofs. This is the visual route hub.
At (29%,24%): upper-left INN AND SMITH STREET, a short row of two small limewashed houses with tile roofs, amber lantern at inn, one soot-dark chimney and little wood stack.
At (80%,66%): eastern OLD PIER, a short wooden jetty angled into the shallow bay, tiny salt-stained warehouse and a small slender off-white stone lighthouse with rust-colored cap near the water.
At (61%,21%): upper WINDMILL HILL, unmistakable white stone windmill with four tan cloth sails, golden field rows and a small muted blue-green greenhouse.
Hints of narrow paths between areas only, using thin pale dirt tracks within continuous green land. The only navigable connections indicated are coast-center, center-inn, center-pier, center-hill, inn-hill and coast-pier following the shore; the game will add authoritative path markings on top. Prefer lightly suggested tracks and clear continuous ground over inaccurate or prominent invented roads. Leave grassy gaps around each small landmark cluster for labels the game will add. Keep all landmarks well inside the image.
No text, typography, labels, symbols, pins, frame, compass rose, UI, arrows, coast-to-sea bridge or decorative legend. No scene panels. Avoid perspective that suggests a conventional landscape horizon; this is an illustrated map seen from above. No borders, no watermark.
```

</details>

## 实机图像生成记录

本批使用内置 ImageGen。场景沿用海湾手绘水粉风格、固定视点、无人物文字的全屏底图，底部留出连续步行区域。下面记录每张图的专用场景提示、两张透明图集的编辑提示和羊毛图标提示。路径相对于游戏目录。

<details>
<summary>assets/scenes/inn_street.webp</summary>

```text
Coastal old village street. Far left INN with canvas awning and amber lamp, street-level arched open door centered X=22% with threshold at Y=67%. Low timber smithy with chimney on right with open door X=80% Y=78%, iron supply and logs stacked alongside rather than in front. Street station y=76 is clear and wide, cobblestone pedestrian floor for full bottom 40%. Narrow visible path to the upper-right highland from x=92%, larger clear path out toward the camera at x=50%. Distant pale cliffs and bay light in upper sky between roofs. No major objects cover lower third.
```

</details>

<details>
<summary>assets/scenes/old_pier.webp</summary>

```text
The Old Pier on the southeast coastal shore. Small red-tiled fisher cottage on far left, roofed enclosed fish market at left-center with open doorway at 34% of width and 76% of height. Central low timber warehouse with its double door around 62% width, 77% height. Far right a slim cream stone lighthouse with rust cap and walkway to its base near x=88% y=63%. Wide flat boardwalk or stone dock travels horizontally through ENTIRE lower 30% of canvas, including bottom left and bottom right exits. Sea only in background and right edge above walkable boardwalk. Sparse baskets and net rack behind walkway. Clear foreground. Silver haze over sea in distance.
```

</details>

<details>
<summary>assets/scenes/windmill_hill.webp</summary>

```text
Coastal highland. Pale practical iron and glass greenhouse on left, with door threshold around x=28% y=80%, wheat fields just left of center, white stone tower mill with four linen-canvas sails on RIGHT, door threshold x=72% y=79%. Small overlook along distant rise at center. The bay off in the distance. Sheep on high far-right pasture but away from walking foreground. An open dirt path skirts the fields in a band spanning the bottom 29% of image; broad flat trail from bottom center leading to both doors and running off far left, no fence or geographical obstacle across that trail. Wheat rows sit mostly uphill.
```

</details>

<details>
<summary>assets/scenes/inn_interior.webp</summary>

```text
Indoors at a small harbor inn. Left reception counter around x=.25 y=.66 with ceramic bowl. Center wall stand with guest book at x=.50 y=.44. Right alcove with made bed, sea blue linen and wooden bed frame; foot of the bed around x=.77 y=.70. Amber wall lamp and daylight from harbor facing window. Floor is old terracotta with broad open space in front of all fixtures. View from just outside of bottom-center entry.
```

</details>

<details>
<summary>assets/scenes/blacksmith_interior.webp</summary>

```text
Indoors in a modest stone coastal smithy. Forge hearth is left against the back wall centered x=.23, its front ending around y=.68. Actual iron anvil on wooden block in middle at x=.50 ending near y=.71 and work bench with small tools at x=.77 ending near y=.71. Props behind front edges, salt-worn wood and minimal soot, orange embers inside hearth. Stone floor below all fixtures runs uninterrupted to entrance.
```

</details>

<details>
<summary>assets/scenes/fish_market_interior.webp</summary>

```text
Indoors at old harbor fish market. Left wooden trade counter on x=.23 front at y=.69, antique scale on top. Center sorting table x=.50 at y=.71, right insulated wooden ice cabinet at x=.77 and y=.71. Wide bay window towards well-lit calm blue sea. Weathered damp floor and rail to hang nets on back wall. Leave broad uninterrupted walkway in foreground. No people or fish on floor.
```

</details>

<details>
<summary>assets/scenes/windmill_mill_interior.webp</summary>

```text
Indoors in coastal stone windmill. On x=.23 a wooden grain hopper, center x=.50 large horizontal stone mill wheels driven by wooden gears and axle, right x=.77 flour bagging counter. Front end of all workstations across y=.68, very broad clear stone floor in foreground for walking throughout. Powder stains on wood. Soft early daylight from windows, matte walls and recognizable sturdy production machinery.
```

</details>

<details>
<summary>assets/scenes/herb_greenhouse_interior.webp</summary>

```text
Indoors in small iron-framed greenhouse with weathered limestone base, light gray sage glass frame. Left x=.23 seedling tray workbench, center x=.50 potting table, right x=.77 raised low herb beds with nodding blue bell-shaped flowers. Front edge of fixtures across y=.70. Foreground walkway of square limestone tiles, no obstacle or plants in lower 26%. Soft diffuse daylight and sea glimpsed through glass.
```

</details>

<details>
<summary>assets/entities/npc_{innkeeper,blacksmith,captain,fisher,miller,shepherd}.webp</summary>

```text
Edit this six-character game reference lineup into a practical production sprite source sheet. Preserve all six distinct costumes, faces, occupation and body proportions. Arrange them in a perfectly regular 3-column 2-row grid of non-overlapping characters at roughly the same scale, in reading order. First row Mara innkeeper with red apron and bun; Garrick broad blacksmith in leather apron and rolled rust shirt; Barton old captain slate blue coat, white beard and knit cap. Second row Finn lean fisherman, dark auburn hair, shorter teal jacket, striped undershirt, ochre scarf; Orin tall thin white-haired miller wearing oatmeal apron, his flour-sack motif; Nia young shepherd girl, short ochre cape, braids, slim shepherd's crook. Standing relaxed three-quarter front neutral, whole head to both boots. Slightly simplify the very detailed ink textures to match 2.5D game sprites. Legs positioned clearly separated under garments, simple neutral hands at sides, no scenery. Equal whitespace (at least 7% of each cell) on all sides. True transparent background, no white or colored matte, no floor shadows, no checker texture, text, numbers, baselines, strokes between cells or extra figures. Each cell must hold ONE full head-to-boots figure with clear alpha separation.
```

</details>

<details>
<summary>assets/items/{fish_raw,prepared_meal,wheat_grain,flour,iron_ore,iron_ingot,timber,repair_tools,glass_bottle}.webp</summary>

```text
Edit this concept sheet into a game inventory icon atlas with genuine transparent background. Preserve the subject identity and paint treatment of all NINE objects and layout. Exactly 3 columns 3 rows, on-grid, left-to-right row-major: raw silver-blue fish, low red ceramic bowl of hot fish stew, tied yellow wheat sheaf; pale cloth bag of flour, rough gray iron ore pair, one gray cast iron ingot; stack of golden sawn timber, red repair kit with hammer and tongs, small green-blue empty glass bottle. Clean gouache and fine soft ink, three-quarter angled view, readable at 40 px. Each object padded by at least 8% of cell width and height, centered in its equal cell, no overlap or crops. Completely transparent around each symbol, no ground shadows or opaque rectangular background, no text or panel grid. Preserve the steam only if subtle and genuinely translucent.
```

</details>

<details>
<summary>assets/items/wool.webp</summary>

```text
Single standalone fantasy coastal village game inventory icon on a genuinely TRANSPARENT background. A single compact little cloud of curly creamy off-white raw sheep fleece, loosely tied in the middle with one slightly faded teal cord and a little knot, resting sideways, warm taupe contours, a few readable sweeping locks. Hand-painted watercolor gouache animation art with crisp thin sepia ink modeling, warm upper left light. Clear high contrast at 36 pixels. Object centered at 78 percent canvas width, generous transparent padding. No scene, no labels, no text, no shadow, no background, no sheep, no panel, no yarn ball, no extra objects.
```

</details>
