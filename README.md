# lqa-toolkit

给游戏本地化 LQA 用的一套小工具，由两部分组成，**互不依赖**：

| 部分 | 是什么 | 需要装什么 |
|---|---|---|
| **[lqa-kit](lqa-kit/)** | 纯离线的 HTML 工具：查错、单句重音、任务级线索分析、AI 提示词 | 什么都不用装，双击打开 |
| **[dsh-lqa-panel](dsh-lqa-panel/)** | DeepSeek Harness（DSH）插件：在输入框下方粘贴整段文案，发给当前会话做全查 | 需要 DSH Web |

## 我只要其中一样

**只要离线工具**：不用管插件。下载这个仓库（或用 GitHub Pages 在线版），双击 `lqa-kit/register-check.html` 就能用。插件代码可以完全忽略。

**只要插件**：不用管 lqa-kit。在 DSH 里按包名安装 `dsh-lqa-panel`（见下方），仓库其它文件不需要下载到本地。

**两个都要**：它们互补，不是二选一。离线工具负责"词级、快、不联网"的粗筛；插件负责"整段、带上下文"的全查。

---

## A. 离线工具（零安装）

1. 下载仓库（`Code → Download ZIP`）或直接打开在线版：`https://<你的用户名>.github.io/lqa-toolkit/lqa-kit/register-check.html`
2. 双击 / 打开 `lqa-kit/register-check.html`
3. 把英文（或中英对照两列）粘进去，看红黄提示

| 文件 | 干什么 |
|---|---|
| `lqa-kit/register-check.html` | 查美式用词、现代口语、时代错置、英式拼写、标点、全角字符、漏译、占位符、术语不一致；支持中英双语对照 |
| `lqa-kit/stress-lab.html` | 单句逻辑重音：这句话该重读哪个词 |
| `lqa-kit/quest-stress.html` | 整条任务级：先填事实表，再判断哪句是线索、哪句要藏 |
| `lqa-kit/ai-lqa.html` | 生成给大模型用的全查提示词（自动判直译/改写；复制去问，不联网） |

## B. 插件 dsh-lqa-panel

要求：DSH 桌面版（Web UI）。

**方式 1：按包名安装（已发布到 npm）**

```
dsh-lqa-panel
```

在 DSH 的「插件」页点安装，粘贴上面的包名，或用插件工具安装同名 bundle。npm 页面：https://www.npmjs.com/package/dsh-lqa-panel

**方式 2：本地目录安装**

```
C:\path\to\lqa-toolkit\dsh-lqa-panel
```

（git 直装要求插件位于仓库根目录，单仓库放两个项目时用上面两种方式；要 `github:` 直装就把 `dsh-lqa-panel` 单独开一个仓库。）

安装后**刷新页面**（按钮没出现就重启 DSH），输入框下方会出现「LQA 通读」。点开、粘贴文案、选层、发送。

详见 [dsh-lqa-panel/README.md](dsh-lqa-panel/README.md)。

---

## 怎么让别人在 DSH 里"搜到"

三条路，确定性从高到低：

1. **按包名安装（确定可用）**：把 `dsh-lqa-panel` 发布到 npm，别人知道包名就能在插件页安装。不需要上架。
2. **本地目录安装（确定可用）**：下载仓库后把 `dsh-lqa-panel` 目录路径交给安装器；适合自己人先试。
3. **DSH「发现」页搜到（不保证）**：发现页读的是官方维护的插件索引（例如 `https://cdn.dsh.so/market/top-rank.json`），不是 npm 搜索。发布到 npm **不会**自动进这个列表；上架需要索引维护方收录，本仓库不掌握该流程。

所以现实做法：**npm 包 + GitHub 仓库，README 写清包名和安装命令**。被别人在发现页搜到当加分项，别当发布前提。

## 隐私与 NDA（请先读）

- `lqa-kit/` 里的工具全部是本地 HTML，不联网、不上传、不读游戏进程。
- `dsh-lqa-panel` 只是把你在输入框里写的文本作为普通消息发给你自己的 DSH 会话，再由当前会话模型处理。文本仍会作为推理输入发往模型服务。
- **不要**把公司未上线的游戏文本粘进任何在线工具/对话，除非你已确认公司允许。拿不准就先问项目负责人。

## License

MIT。见 [LICENSE](LICENSE)。
