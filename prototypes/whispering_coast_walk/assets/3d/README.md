# 风车港场景组件

[Quaternius · Medieval Village MegaKit](https://quaternius.itch.io/medieval-village-megakit) 的 Standard 版以 [CC0 1.0](CC0-1.0.txt) 发布。源文件取自 [J-Ponzo 的 glTF 镜像](https://github.com/J-Ponzo/gltf-medieval-village-megakit/tree/21104b4045261c28fc312360841ed1a7b0ac8782)。项目只收录本次选取的组件。目录保留原始英文编号，运行时无需外网。

新增道具来自 Kay Lousberg 发布的三套 CC0 1.0 素材，版本固定在 [清单](catalog.json) 的 `packs` 字段。各包原始许可见 [田野与农具](hexagon-license.txt)、[店铺陈设](dungeon-license.txt)、[客房家具](furniture-license.txt)。

## 复用

打开 [组件预览](http://127.0.0.1:4180/docs/visual-review/street.html#models)，选中组件复制编号。场景里的重复物件通过 `src/open/library.js` 中的 `villageBatch` 按网格合批。室外模型在 `src/open/scenery.js` 合批，建筑与街头陈设分别见 `town.js` 和 `street.js`。室内在 `rooms.js` 中按房间和可隐藏的墙面分别合批。

```js
place('Prop_Crate', x, height(x, z), z, Math.PI / 6, 0.9);
world.block(x, z, 1, 1, 1);
```

距离单位为米，Y 轴向上，绕 Y 轴的角度为弧度。原始组件保留各自拼装原点，如木门从铰链开始、窗户以楼层地面为基准。碰撞、店铺入口和工位由游戏管理，改动时要复测通行路线。显示与交互分别由模型和游戏定义决定。

## 离线重新打包

从上述 Quaternius 镜像解压 glTF 目录。将 [Medieval Hexagon](https://github.com/KayKit-Game-Assets/KayKit-Medieval-Hexagon-Pack-1.0)、[Dungeon Remastered](https://github.com/KayKit-Game-Assets/KayKit-Dungeon-Remastered-1.0)、[Furniture Bits](https://github.com/KayKit-Game-Assets/KayKit-Furniture-Bits-1.0) 三个仓库解压到同一个目录。每个包的目录名使用清单中的 repo 加上 `-main`。游戏运行直接使用 `village.glb`。仅在变更模型清单时需要打包工具。在游戏目录运行以下命令，把最后一行的路径替换为解压后的目录。

```bash
build_dir=$(mktemp -d)
npm install --prefix "$build_dir" @gltf-transform/core@4.5.1 @gltf-transform/functions@4.5.1 sharp@0.34.5
cp scripts/pack-village.mjs "$build_dir/"
node "$build_dir/pack-village.mjs" /path/to/glTF /path/to/kaykit
```

脚本按 `catalog.json` 筛选、合并网格资源，去除重复贴图，保留基础色、透明裁剪和法线，统一粗糙度。贴图最大宽度为 768 像素。修改清单后同步检查 `open-world.spec.cjs` 的预期组件数量。

`src/open/vendor/GLTFLoader.min.js` 取自 Three.js 0.180.0 的 examples/jsm/loaders/GLTFLoader.js，以 esbuild 合并所需工具函数并压缩。three 依赖指向本地 three.module.min.js，沿用同目录 THREE-LICENSE.txt。

## 海岸与林地

自然素材在 `nature/` 中，本地加载。使用 [Poly Haven 的 CC0 许可](https://polyhaven.com/license) 和 [EZ Tree 1.1.0 的 MIT 许可](nature/EZ-Tree-MIT.txt)。来源与用途如下。

| 素材 | 用途 |
| --- | --- |
| [Boulder 01](https://polyhaven.com/a/boulder_01)、[Namaqualand Boulder 02](https://polyhaven.com/a/namaqualand_boulder_02) | 岸石、离岸石块和碎石 |
| [Coast Rocks 05](https://polyhaven.com/a/coast_rocks_05)、[Coastal Cliff 02](https://polyhaven.com/a/coastal_cliff_02) | 潮间礁石与远处海岛 |
| [Coast Sand 01](https://polyhaven.com/a/coast_sand_01)、[Grass Ground](https://polyhaven.com/a/grass_ground)、[Japanese Zelkova Bark](https://polyhaven.com/a/japanese_zelkova_bark) | 沙地、草地与树皮 |
| [Daniel Greenheck · EZ Tree](https://github.com/dgreenheck/ez-tree) | 橡树、松树与白蜡树的三张透明枝叶贴图，海岸柏树复用松枝贴图 |
| [SamG-Coder · ProcThreeTree](https://github.com/SamG-Coder/ProcThreeTree/tree/d356b5c5124018a261aa0cd99e2758a0cb883e10) | 蒙特雷柏的迎风修枝与背风冠层、林下蕨类的羽状复叶，遵循 [MIT 许可](nature/ProcThreeTree-MIT.txt) |

`src/open/vendor/proc-three-tree.js` 从上游的 [monterey.js](https://github.com/SamG-Coder/ProcThreeTree/blob/d356b5c5124018a261aa0cd99e2758a0cb883e10/src/monterey.js) 和 [fronds.js](https://github.com/SamG-Coder/ProcThreeTree/blob/d356b5c5124018a261aa0cd99e2758a0cb883e10/src/plants/fronds.js) 提取两段生成函数，改用本地 Three.js，省略编辑器和物种目录。项目在 `src/open/botany.js` 中适配分枝曲线、树冠密度、叶片网格和细节级别。

`shore.glb` 含四种岩石网格、三种远景简化网格及配套的颜色与法线贴图。模型沿海岸按区块实例化，细节等级随相机距离变化。海崖两端在加载时弯曲并沉入海面。海岛上的树木使用射线检测定位。树干和树冠按树种共用几何体，远处省略细枝与根须，切换距离保留 3 米缓冲，轻量模式根据太阳方向投射简化的林下阴影。

### 重新打包

从上表下载 4 个 1K glTF 模型和 3 套 1K JPG 材质。每套放在以 Poly Haven ID 命名的目录，模型目录保留 `textures/` 子目录，glTF 入口文件名为 `<ID>.gltf`，二进制文件保留原名。以 `boulder_01` 为例，目录中有 `boulder_01.gltf`、`boulder_01.bin`、`textures/boulder_01_diff_1k.jpg` 和 `textures/boulder_01_nor_gl_1k.jpg`。材质目录直接放 JPG 文件。将以下命令里的 `/path/to/polyhaven` 改成这些目录的共同上级路径，在游戏目录执行。

```bash
build_dir=$(mktemp -d)
npm install --prefix "$build_dir" @gltf-transform/core@4.5.1 meshoptimizer@1.3.0 sharp@0.35.6 @dgreenheck/ez-tree@1.1.0
cp scripts/pack-nature.mjs "$build_dir/"
node "$build_dir/pack-nature.mjs" /path/to/polyhaven "$build_dir/node_modules/@dgreenheck/ez-tree/src/lib/assets/leaves" assets/3d/nature
```
