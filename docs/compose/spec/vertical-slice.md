---
feature: vertical-slice
status: delivered
updated: 2026-09-21
branch: feat/vertical-slice
commits: 1b4e26b..928fe5c
---

# 横版过关垂直切片（妖途 · 黑风隘）

## Report

**What was built** — 在空仓库上落地可运行的 Phaser 3 横版清版垂直切片「黑风隘」：街机三连/跳攻/冲刺/抓投、5 波妖群硬门推进、关底 Boss「黑风熊将」（横扫/震地/冲锋 + 60%/30% 阶段）、局内 EXP 三选一强化、词缀装备/场景武器/药品掉宝、局外金币与淬体/开锋/悟性解锁（localStorage）。纯逻辑（progression/combat/meta/rng）与场景解耦并有 Vitest 覆盖；CC0 Kenney/OGA 素材用于视差与角色/地面裁切，缺失时程序化占位仍可玩。未使用《黑神话：悟空》官方资产。

**Verification** — `pnpm run typecheck` PASS；`pnpm test` PASS（12 tests）；`pnpm run build` PASS（Vite production）。独立审查两轮：首轮指出 Boss 招式/门闸反向/波次未硬门/素材未用等；修复后复审确认 T3 Boss 招式与阶段、门闸内锁、波次硬门、投技伤害、升级三选一与防御单源均已解决；素材裁切顺序与冲锋刷帧等 residual 在交付前一并修复。

**Journey log** —
1. 空仓库：先 git init + worktree `feat/vertical-slice`，再 Phaser3+Vite 脚手架（避开 create-vite 非空目录取消）。
2. pnpm 11 忽略 package.json 的 onlyBuiltDependencies：改用 `pnpm-workspace.yaml` + `allowBuilds.esbuild: true`。
3. 免费像素：CraftPix 多需账号，交付选用 Kenney/OGA CC0 直链；黑神话风格以西游公有领域意象自绘/占位。
4. 审查教训：Boss 不可只做成厚血 Enemy；门闸方向与「未清场不推进」必须写进场景钳制逻辑。
5. 纹理裁切必须在程序化 `make()` 占位之前执行，否则 external pack 永远无法顶替占位键。

## [S1] Problem

用户希望开发类似《恐龙战记》《名将》《三国志》的横版清版格斗游戏，背景与关卡结构借鉴《黑神话：悟空》的西游意象（使用公有领域《西游记》设定，不使用受版权保护的美术/文本资产），并带有成长性与随机性。当前仓库为空，缺少可运行的核心循环与可验证的系统契约。

首期目标不是完整游戏，而是一条可通关的垂直切片：证明「街机清版战斗 + 局内成长随机 + 局外解锁」能形成可玩闭环。

## [S2] Design

### 已定决策

| 轴 | 决策 |
| --- | --- |
| 技术栈 | Web + TypeScript + Vite + Phaser 3 |
| 首期范围 | 垂直切片：第 1 关 + Boss + 成长掉宝 |
| 美术 | 免费像素素材包；缺失时用程序化色块占位，禁止使用黑神话官方资产 |
| 战斗 | 街机清版：三连普攻、跳跃攻击、抓投；敌群刷兵 |
| 联机 | 单人优先；实体层预留 `Player[]` |
| 随机/成长 | 经验升级三选一、随机装备词缀、局内消耗与场景武器、局外货币解锁 |

### 关卡结构（S2 关卡）

关卡 ID：`black-wind-pass`（黑风隘）。灵感来自黑风山序章的**节奏结构**（林道 → 妖群 → 寺院废墟 → 关底 Boss），内容与命名均为公有领域西游意象的原创表达。

- 世界宽约 4800px，地面线 `groundY = 520`，相机横版跟随玩家。
- 波次刷怪（横坐标触发，未清场不推进）：
  1. x=600：狼×2
  2. x=1200：蛇妖×1 + 狼×2
  3. x=2000：行脚僧妖×1 + 蛇妖×2
  4. x=2800：狼×2 + 僧妖×1 + 蛇妖×1
  5. x=3600：僧妖×2 + 蛇妖×1
- x=4000 为 Boss 门闸（关门锁场）；x=4400 刷新 Boss「黑风熊将」。
- 场景：视差背景（远山/林木/寺院剪影）+ 地面平台；像素素材优先，程序化矩形兜底。

### 战斗契约（S2 战斗）

- 玩家操作（交付实现）：`A/D` 或方向键移动，`W/K/↑` 跳跃，空中 `J` 跳跃攻击，地面 `J` 三连普攻，`Space` 冲刺，对 HP≤45% 的非 Boss 敌人按 `E` 抓取后再按 `J/E` 投出。原 Spec 中「K=跳跃攻击、W/S 纵深」已修订为上述映射；纵深可选未做。
- 普攻三连：伤害倍率 `[1.0, 1.15, 1.45]`；跳跃攻击 `1.35`；抓投 `2.2`。
- 受击无敌帧 800ms；击退与轻浮空用于清版节奏。
- 敌人类型与数值（`src/game/balance.ts` 为唯一数据源）：
  - `wolf` 狼妖：HP28 / ATK6 / 速95 / EXP8
  - `snake` 蛇妖：HP22 / ATK5 / 速120 / EXP7
  - `monk` 僧妖：HP40 / ATK8 / 速80 / EXP12
  - `boss` 黑风熊将：HP420 / ATK14 / 速70 / EXP120，招式：横扫、震地、冲锋 + 近身斩；阶段：≤60% HP→P2，≤30% HP→P3（冷却递减）
- 敌 AI：接近 → 攻击前摇 → 出招 → 后摇；Boss 使用 `Boss.ts` 招式表并在门闸内作战。

### 成长与随机（S2 成长）

数据层已落地于 `src/game/progression.ts` + 单测；场景层负责展示与应用。

1. **经验升级 + 三选一**
   - 击杀获得 EXP；升级阈值 `EXP_CURVE = [0,40,100,180,...]`。
   - 升级暂停战斗，从强化池随机抽 3 项（无重复）：力道（攻+3）、根骨（血+20并回复）、怒意（连段窗口缩短）、机缘（暴击+5%）、护体（减伤8%）、身法（移速+12%）。
2. **随机装备与词缀**
   - 小怪按权重掉宝：治疗45 / 金币30 / 场景武器15 / 装备10。
   - Boss 必掉 1 件装备（词缀数 1–2，权重偏向多词缀）。
   - 词缀：锐利/厚实/会心/嗜血/疾风/赤焰；装备槽：weapon / trinket，同槽替换。
3. **局内消耗与场景武器**
   - 治疗：+20~35 HP。
   - 场景武器：木板（攻+8，6次）、断枪（攻+12，4次），耗尽损坏。
4. **局外货币与永久解锁**
   - 金币 `coins` 持久化到 `localStorage`（key：`my-dnf.meta.v1`）。
   - 解锁：淬体40（开局血+15）、开锋50（开局攻+2）、悟性60（开局暴击+3%）。
   - 死亡可重开本关；保留已购解锁与金币。

### 架构（S2 架构）

```
src/
  main.ts                 # Phaser.Game 入口
  game/
    balance.ts            # 数值与关卡配置（唯一真源）
    types.ts              # 共享类型
    rng.ts                # 可播种 RNG
    progression.ts        # 经验/强化/装备/掉宝/局外
    meta.ts               # localStorage 元进度
    combat.ts             # 伤害结算/防御/Boss 阶段（纯函数，可测）
    runState.ts           # 单局运行态
    textures.ts           # 程序化占位 + CC0 素材裁切别名
    scenes/
      common.ts           # BootScene + TitleScene（资源加载/标题）
      UIScene.ts          # HUD：血条/EXP/金币/装备/升级三选一
      Level1Scene.ts      # 黑风隘：波次、镜头、Boss、胜负
    entities/
      Player.ts           # 单人；grabTarget 等预留双人扩展
      Enemy.ts
      Boss.ts             # 横扫/震地/冲锋 + 60%/30% 阶段
      Pickup.ts
```

- 纯逻辑（progression/combat/rng/meta）与 Phaser 场景解耦，Vitest 覆盖纯逻辑。
- 素材管线：`public/assets/` 存放免费像素包；加载失败自动回退程序化纹理，保证可玩。
- 构建：`pnpm dev` / `pnpm test` / `pnpm typecheck` / `pnpm build`。

### 错误与边界（S2 边界）

- 掉宝 roll 在空池时回退为金币。
- 升级选项不足 3 个时允许重复未满项，保证 UI 始终 3 选 1。
- 装备替换后属性重算自基础面板 + 全部装备词缀。
- Boss 未死亡不可离开门闸区域；玩家死亡显示结算（本关金币入账 meta）并可重开。
- 元进度 JSON 损坏时回退为 0 解锁，不抛出未捕获异常。

### 测试边界（S2 测试）

- 必测纯逻辑：经验升级余量、三选一唯一性、装备属性合成、固定种子掉包可复现、Boss 掉装备、meta 解锁生效。
- 不强制场景 E2E；构建与类型检查作为交付门禁。

## [S3] Out of Scope

- 在线联机、本地双人同屏玩法（仅预留实体数组与输入抽象）。
- 第 2 关及以后关卡、过场叙事、配音。
- 使用《黑神话：悟空》官方美术/文案/关卡名/剧情文本或任何侵权资产。
- 硬核连段/取消/浮空无限连、完整技能树、锻造合成。
- 移动端触控优化、手柄映射（键盘优先）。
- 服务器存档与账号系统。

## Tasks

- [x] T1: 关卡场景与刷波 — acceptance: 可从起点走到 Boss 门，5 波敌人按配置触发，清场后门开/推进，相机跟随 (covers: S2 关卡, S2 架构)
- [x] T2: 玩家街机战斗 — acceptance: 三连普攻、跳攻、冲刺、抓投可对敌造成伤害并击退；受击有无敌帧；血量归零进入结算 (covers: S2 战斗, S2 架构; depends: T1)
- [x] T3: 敌人 AI 与 Boss 战 — acceptance: 三类小怪有接近-攻击行为；Boss 存在且在门闸内施放至少 3 种招式；击杀 Boss 触发通关 (covers: S2 战斗, S2 关卡; depends: T2)
- [x] T4: 掉宝与场景武器/治疗 — acceptance: 击杀按权重掉落；治疗可回复；场景武器有次数并可消耗攻击 (covers: S2 成长; depends: T2)
- [x] T5: 经验升级三选一 UI — acceptance: 获得足够 EXP 弹出三选一，选择后属性或战斗参数变化且可验证 (covers: S2 成长; depends: T2)
- [x] T6: 装备词缀穿戴与替换 — acceptance: 拾取装备后可穿戴/替换，面板数值按 base+affix 变化 (covers: S2 成长; depends: T4)
- [x] T7: 局外货币与永久解锁 — acceptance: 金币写入 localStorage；解锁后重开本关开局属性包含解锁加成 (covers: S2 成长, S2 边界; depends: T3)
- [x] T8: 像素素材接入与占位回退 — acceptance: 免费素材置于 public/assets 并被场景使用；删除素材文件后游戏仍可启动游玩（占位纹理） (covers: S2 关卡, S2 架构)
- [x] T9: HUD 与结算界面 — acceptance: 显示 HP/EXP/金币/当前装备；死亡与通关结算展示金币与重开入口 (covers: S2 架构, S2 边界; depends: T5, T7)
- [x] T10: 纯逻辑测试与构建门禁 — acceptance: `pnpm typecheck`、`pnpm test`、`pnpm build` 全部通过 (covers: S2 测试)
