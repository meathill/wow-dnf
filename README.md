# 余火 · 夜袭兽人营地

第三关可玩样板。猎人在前哨避开巡逻队，进入囚笼区救人，向右带队撤离。[在 GitHub Pages 上试玩](https://meathill.github.io/wow-dnf/)。

## 试玩

使用桌面浏览器打开构建后的 `dist/night-rescue.html`，可离线运行。开发环境使用 Node.js 24+ 与 pnpm，执行 `pnpm install` 和 `pnpm dev`。使用同一个浏览器和地址继续游戏，存档只记录区域入口。

| 操作 | 键位 |
| --- | --- |
| 地面走位、低身潜行 | WASD 或方向键，按住 Shift 放轻脚步 |
| 短刀连击、射箭、跳跃、闪避 | J、K、L、空格 |
| 向面朝方向投石、布置兽夹 | F、Q |
| 营救、包扎 | 靠近俘虏按住 E 救人，按 H 包扎 |
| 读取区域入口、暂停与重开、音效 | R、Esc、M |

听见声响的哨兵会查看动静。确认发现猎人的个体持续戒备，暴露后仍可战斗、继续救援或读档。救人后等同伴跟上再向右离开。结算显示救援、惊动和击倒人数。

## 资源与验证

- [角色技能](https://aigameskills.com/zh/skills/pixel-sprite-animator) 1.3.0 的网格和品红底要求用于角色原图，1.4.0 版切帧工具用于图集。项目内保留一份可复现的脚本。
- [横版战场](https://aigameskills.com/zh/skills/pixel-belt-stage) 1.0.0 的分层规则用于场景和道具。图像由 Codex 的 ImageGen 绘制。场景采用独立底图、深度排序的道具和动态火光。
- [打击音效](https://aigameskills.com/zh/skills/retro-sfx-synthesizer) 1.2.1 用于本地合成短音效。运行时无需联网或密钥。
- 公开仓库包含游戏运行资源。重新制作图集和音效的 `pnpm assets` 需要本地美术原稿，构建和发布无需执行此命令。
- 执行 `pnpm typecheck`、`pnpm test` 和 `pnpm build` 完成本地验证。一般开发不需要复制或发布 dist 目录。

## 发布到 GitHub Pages

只有推送 Git 标签才启动 [发布工作流](.github/workflows/pages.yml)。普通分支推送、PR 和删除标签不构建。请在想发布的提交上创建新标签，例如：

```bash
git tag -a v0.2.1 -m "发布 0.2.1"
git push origin v0.2.1
```

Actions 在标签指向的提交上安装锁定依赖、运行类型检查和测试，再构建游戏。Pages 只接收单文件试玩版作为 `index.html`，项目子路径和离线版使用同一套资源。
