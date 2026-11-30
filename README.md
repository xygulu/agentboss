# AgentBoss · 手机上的 agent 控制端

**手机派活，电脑干活。** 把跑在你自己电脑上的 Claude Code / Codex / OpenCode / Hermes 装进手机：不用看屏幕、不用打字，听播报、按音量键说话就能推进任务。会话、代码、密钥都留在你自己的机器上。

- **语音优先**：agent 干完活、卡住了，App 直接语音播报完成、进展和卡点；你按音量上键说话、下键发送，全程不用打字、不用盯屏幕——为走路、骑车、开车这些不方便看手机的时刻设计
- **窗口完全一致**：手机显示与电脑窗口实时一致、双向同步，手机上输入的内容实时出现在电脑窗口里，不是另做一套聊天界面
- **产出物随身看**：agent 的产出物在手机上直接查看、预览，不用回到电脑前确认结果
- **模型自由**：优先接 **magpie** 模型路由网关——供应商和 key 只在你自己电脑上配一次，手机上「🔀 路由」按 agent 一键切模型；没装 magpie 也能用，退回兼容 cc-switch 的供应商切换，不绑任何一家

官网：**[https://www.codeboss.me](https://www.codeboss.me)**（安装教程、自建部署、iOS 版都在这里）。

## 快速开始（接官方中继，三步能用）

1. **电脑装 host**（装完菜单栏/托盘出现 **BossHost** 图标）：
   - **macOS**：下载 [bosshost-mac.dmg](https://github.com/xygulu/agentboss/releases/latest/download/bosshost-mac.dmg)，双击打开，把 **BossHost.app** 拖进「应用程序」，打开 App 点「**安装 BossHost 服务**」；然后菜单栏图标 →「显示配对二维码」。
   - **Windows**：下载 [bosshost-windows-setup.exe](https://github.com/xygulu/agentboss/releases/latest/download/bosshost-windows-setup.exe)，双击一路下一步；托盘图标 →「显示配对二维码」。
   - **Linux x64**（Ubuntu / Debian / 云主机都行）：一条命令装好，装完终端直接出二维码：
     ```bash
     tmp=$(mktemp -d) && curl -fsSL https://github.com/xygulu/agentboss/releases/latest/download/bosshost-linux-x64.tar.gz | tar xz -C "$tmp" && bash "$tmp"/codeboss-*/install-linux.sh && rm -rf "$tmp"
     ```
2. **手机装 App**：[安卓 APK](https://github.com/xygulu/agentboss/releases/latest/download/agentboss-android.apk)；iOS 见[官网指引](https://www.codeboss.me/ios.html)。登录页选「官方服务器」注册/登录。
3. **扫码配对**：扫第 1 步里 host 打出的二维码（无头服务器就把终端里的配对码粘到「或粘贴配对码」），发出第一条消息。

不想用官方中继？同一份代码可以自建，见下方「自建中继（可选）」。

从源码装（改代码 / 自建开发）：clone 本仓后 `bash host/install.sh`（Linux 用
`host/install-linux.sh`，Windows 用 `host/install.ps1`），再登记到中继：

```bash
# 官方托管中继
python3 host/server.py --enroll https://relay.codeboss.work 我的开发机
# 自建中继：换成你的域名
python3 host/server.py --enroll https://你的域名 我的开发机
```

安装包都自带 Python；只有从源码装才需要 Python 3.10+。自己编译安卓 App 要自备签名
keystore（`clients/android/build.sh` 缺它会直接退出）。

### 模型路由（可选，推荐）

手机切模型以 **magpie**（本机模型路由网关，`127.0.0.1:3425`）为底座：在电脑上装好
magpie 并配好供应商/key，手机上的「🔀 路由」就能按 agent 看额度、切模型。不装也能用——
模型切换自动降级到 cc-switch 的供应商面板；安装包里若带了 magpie 会自动拉起。

## 下载

| 内容 | 链接 |
|---|---|
| 官网 | [https://www.codeboss.me](https://www.codeboss.me) |
| host（macOS） | [bosshost-mac.dmg](https://github.com/xygulu/agentboss/releases/latest/download/bosshost-mac.dmg) |
| host（Windows） | [bosshost-windows-setup.exe](https://github.com/xygulu/agentboss/releases/latest/download/bosshost-windows-setup.exe) |
| host（Linux x64） | [bosshost-linux-x64.tar.gz](https://github.com/xygulu/agentboss/releases/latest/download/bosshost-linux-x64.tar.gz) |
| 安卓 App | [agentboss-android.apk](https://github.com/xygulu/agentboss/releases/latest/download/agentboss-android.apk) |
| iOS App | [官网指引](https://www.codeboss.me/ios.html) |
| 全部版本 | [Releases](https://github.com/xygulu/agentboss/releases) |
| 安装指引 | [官网安装教程](https://www.codeboss.me/guide.html) |

## 价格

| 套餐 | 价格 |
|---|---|
| 免费版 | ¥0（官方中继，自建不限） |
| 体验月 | ¥6.90（每账号限一次） |
| Pro | ¥19/月 · ¥49/季 · ¥129/年 |
| Max | ¥39/月 · ¥99/季 · ¥269/年 |

价格与额度以客户端下单页为准。付费买的是官方中继的免部署和省时间：不用买 VPS、
配域名、搞 TLS、管升级；自建版不限量、永久免费。

## 它能干什么

- **会话流**：手机上看 agent 的实时终端流（全彩镜像、滚动历史持久化），断链自动重连续流
- **发消息**：手机打字/语音 → host 注入当前 agent 会话，逐字流回显
- **审批**：agent 的敏感操作在手机上弹出「在确认什么/选什么/后果」，一键放行或驳回；不确定的操作由风险二审把关
- **产出物**：预览网页/装 App/拍屏，diff 编辑回流会话
- **任务台账**：agent 每轮干完自动记一笔；你回下一句话，模型自己判这轮算认可还是打回，不用手点验收；隔天没人理的「待验收」自动归「已了结」
- **多 agent**：claude / codex / opencode / hermes 一套界面，ACP 适配层接入新 agent

## 架构

```
手机 App ──▶ 中继（relay.py，单文件）◀── host（开发机守护进程）
             能力协商 /r/caps：官方托管版全量，自建版核心链路
```

- **host**：装在你跑 agent 的那台电脑（macOS / Linux / Windows），管理 PTY 会话、屏幕/镜像、工具结果与审批
- **中继**：一个 `relay.py` 单文件（依赖仅 aiohttp），负责手机与 host 的配对、转发与离线消息；官方托管版与自建版是同一份代码
- **App**：Android 与 iOS，登录页可一键切自建服务器

## 自建中继（可选，30 分钟跑起来）

前提：一台 1C1G+ 的 VPS（或家里常开的机器）、一个域名、Python 3.10+。

**systemd（推荐）**

```bash
git clone https://github.com/xygulu/agentboss.git && cd agentboss
sudo bash tools/selfhost/install-selfhost.sh          # 端口 8791
sudo $EDITOR /etc/codeboss/selfhost.env               # 至少填 RELAY_ADMIN_TOKEN
sudo systemctl restart codeboss-relay
curl -s http://127.0.0.1:8791/r/caps                  # {"selfhost":true,...} 即成功
```

**或 docker compose**

```bash
cp tools/selfhost/selfhost.env.sample selfhost.env && $EDITOR selfhost.env
docker compose -f tools/selfhost/docker-compose.yml up -d
```

不想装任何依赖也可以直跑：`pip install aiohttp && RELAY_SELFHOST=1 python3 relay/relay.py`。对外暴露时在前面加一层 nginx/caddy 做 TLS 反代到 8791。

只想要中继、不想 clone 整个仓：分发仓 [xygulu/codeboss-relay](https://github.com/xygulu/codeboss-relay) 里只有 `relay.py` 和部署脚本。完整说明与变量表见 [docs/selfhost-relay.md](docs/selfhost-relay.md)（官网版：https://www.codeboss.me/selfhost.html）。

自建版接法：host 的 `--enroll` 地址换成你的自建中继域名；手机登录页点「使用自建服务器」填同一个地址。升级 host：`git pull && bash host/install.sh`（幂等，原地更新）；自建中继不发放 host 更新包，接官方中继的用菜单里的「检查更新」。

## License

[AGPL-3.0](LICENSE)。用它在自己的机器上遥控自己的 agent，随便改、随便自部署；做成对外服务时，请按 AGPL 条款开源你的修改版。

官方托管版（免部署、我们运维中继与更新通道）请从 App 内引导页了解。
