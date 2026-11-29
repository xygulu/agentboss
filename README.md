# agentboss —— 手机上的 agent 控制端

把 Claude Code / Codex / OpenCode 等 coding agent 装进手机：会话流、审批、语音、
产出物，一个 App 全收。**手机是遥控器，开发机是引擎**——agent 跑在你自己的电脑上，
手机只负责看、批、说、收。

三件套架构：

```
手机 App ──▶ 中继（relay.py，单文件）◀── host（开发机守护进程）
             能力协商 /r/caps：官方托管版全量，自建版核心链路
```

- **host**：装在你跑 agent 的那台电脑（macOS / Linux / Windows），管理 PTY 会话、
  屏幕/镜像、工具结果与审批；一个 agent 内核多端共享。
- **中继**：一个 `relay.py` 单文件（依赖仅 aiohttp），负责手机与 host 的配对、
  转发与离线消息；官方托管版与自建版是同一份代码，用 `/r/caps` 下发能力表，
  缺运营端的端点自动隐藏。开源版可以直接接官方托管中继
  （`https://relay.codeboss.work`），也可以自己部署一份（见 [自建中继](docs/selfhost-relay.md)）。
- **App**：Android（`clients/android`）与 iOS（`clients/ios`），登录页可一键切自建服务器。

能力协商细节见 [docs/selfhost-relay.md](docs/selfhost-relay.md)。

## 下载与文档

| 入口 | 地址 |
|------|------|
| 官网 | https://www.codeboss.me/ |
| App（Android APK） | [agentboss-android.apk](https://github.com/xygulu/agentboss/releases/latest/download/agentboss-android.apk) |
| host（macOS 安装盘） | [bosshost-mac.dmg](https://github.com/xygulu/agentboss/releases/latest/download/bosshost-mac.dmg) |
| host（Windows 安装包） | [bosshost-windows-setup.exe](https://github.com/xygulu/agentboss/releases/latest/download/bosshost-windows-setup.exe) |
| host（Linux x64） | [bosshost-linux-x64.tar.gz](https://github.com/xygulu/agentboss/releases/latest/download/bosshost-linux-x64.tar.gz) |
| 全部版本 | [Releases](https://github.com/xygulu/agentboss/releases) |
| 安装指引 | 本文件「[三十分钟跑起来](#三十分钟跑起来)」 |
| 自建中继部署 | [docs/selfhost-relay.md](docs/selfhost-relay.md)（官网版：https://www.codeboss.me/selfhost.html ） |
| 中继分发包 | [xygulu/codeboss-relay](https://github.com/xygulu/codeboss-relay) |

## 三十分钟跑起来

前提：跑 agent 的那台电脑有 Python 3.10+。要用自建中继再额外准备一台 1C1G+ 的 VPS
和域名。

中继二选一：**直接用官方托管中继**（不必部署，host 里 `--enroll
https://relay.codeboss.work` 即可，手机登录页选「官方服务器」）；或按下面 ① 自建。

### ① 起自建中继（也可以跳过，接官方托管中继）

**systemd（推荐）**

```bash
git clone https://github.com/xygulu/agentboss.git && cd agentboss
sudo bash tools/selfhost/install-selfhost.sh          # 端口 8791
sudo $EDITOR /etc/codeboss/selfhost.env               # 至少填 RELAY_ADMIN_TOKEN
sudo systemctl restart codeboss-relay
curl -s http://127.0.0.1:8791/r/caps                  # {"selfhost":true,...} 即成功
```

只想要中继、不想 clone 整个仓：公开分发仓
[xygulu/codeboss-relay](https://github.com/xygulu/codeboss-relay) 里只有 `relay.py`
和部署脚本（本仓 `tools/selfhost/` 的同步产物）。

**或 docker compose**

```bash
cp tools/selfhost/selfhost.env.sample selfhost.env && $EDITOR selfhost.env
docker compose -f tools/selfhost/docker-compose.yml up -d
```

不想装任何依赖也可以直跑：`pip install aiohttp && RELAY_SELFHOST=1 python3 relay/relay.py`。

对外暴露前面加一层 nginx/caddy 做 TLS 反代到 8791 即可；语音转写（可选）配
`RELAY_DASHSCOPE_KEY`。详文与变量说明见 [docs/selfhost-relay.md](docs/selfhost-relay.md)。

### ② 开发机装 host 并接入

```bash
# macOS / Linux
bash host/install.sh            # Windows: 直接跑上面的 Setup.exe，或用 host/install.ps1
# 接官方托管中继：
python3 host/server.py --enroll https://relay.codeboss.work 我的开发机
# 接自建中继：把地址换成 https://你的域名
```

`--enroll` 把 host 登记到中继；配对信息落在本机配置里，重跑即换中继。

升级 host：这个仓库就是 host 的源码——`git pull && bash host/install.sh`（幂等，
服务原地更新）。自建中继不发放 host 更新包，别指望「检查更新」自动跳到新版本。

### ③ 手机接入

手机装 agentboss App：[下载 APK](https://github.com/xygulu/agentboss/releases/latest/download/agentboss-android.apk)，
或自行构建：`bash clients/android/build.sh`（自行构建需自备签名 keystore——build.sh 按
`products/agentboss/product.json` 里的 keystore 路径找，缺了会直接报错退出，调试可用
`keytool` 自建一个）。
第一次进登录页，点底部**「使用自建服务器」**，填 `https://你的域名`（或扫 host 打出的
二维码）→ 确认后注册、配对全部从零开始，和任何其他中继的数据互不相通。

## 它能干什么

- **会话流**：手机上看 agent 的实时终端流（全彩镜像、滚动历史持久化），断链自动重连续流。
- **发消息**：手机打字/语音 → host 注入当前 agent 会话，逐字流回显。
- **审批**：agent 的敏感操作在手机上弹出「在确认什么/选什么/后果」，一键放行或驳回；
  不确定的操作由风险二审把关。
- **产出物**：预览网页/装 App/拍屏，diff 编辑回流会话。
- **任务台账**：agent 每轮干完自动记一笔；你回下一句话，模型自己判这轮算认可还是
  打回，不用手点验收；隔天没人理的「待验收」自动归「已了结」。
- **多 agent**：claude / codex / opencode / hermes 一套界面，ACP 适配层接入新 agent。

## License

[AGPL-3.0](LICENSE)。用它在自己的机器上遥控自己的 agent，随便改、随便自部署；
做成对外服务时，请按 AGPL 条款开源你的修改版。

官方托管版（免部署、我们运维中继与更新通道）请从 App 内引导页了解。
