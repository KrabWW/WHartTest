# Agent Reach 配置记录

记录时间：2026-06-28

## 当前状态

`agent-reach doctor` 当前结果：10/13 个渠道可用。

已可用：

| 能力 | 当前后端 | 说明 |
| --- | --- | --- |
| GitHub 仓库和代码 | gh CLI | 可读取、搜索、Fork、Issue、PR 等 |
| YouTube 视频和字幕 | yt-dlp | 可提取视频信息和字幕 |
| V2EX 节点、主题与回复 | V2EX public API | 可读取热门主题、节点、主题详情、用户信息 |
| RSS/Atom 订阅源 | feedparser | 可读取 RSS/Atom 源 |
| 全网语义搜索 | Exa via mcporter | 免费，无需 API Key |
| 任意网页 | Jina Reader | 读取网页正文 |
| Twitter/X 推文 | OpenCLI | 复用浏览器登录态 |
| Reddit 帖子和评论 | OpenCLI | 复用浏览器登录态 |
| B站视频、字幕和搜索 | bili-cli | 搜索、热门、排行、视频详情、音频；字幕需 OpenCLI |
| 小红书笔记 | OpenCLI | 复用浏览器登录态 |

尚未解锁：

| 平台 | 缺少什么 | 网站 | 配置命令 |
| --- | --- | --- | --- |
| 小宇宙播客转文字 | Groq API Key | https://console.groq.com | `agent-reach configure groq-key gsk_xxxxx` |
| 雪球 | 登录 Cookie | https://xueqiu.com | 登录后运行 `agent-reach configure --from-browser chrome` |
| LinkedIn | LinkedIn MCP 服务 | https://www.linkedin.com | `pip install linkedin-scraper-mcp`，再 `mcporter config add linkedin http://localhost:3000/mcp` |

## 已安装内容

| 工具 | 版本/状态 | 用途 |
| --- | --- | --- |
| agent-reach | v1.5.0 | 安装器、体检、渠道路由说明 |
| pipx | 已安装 | Python CLI 隔离安装 |
| gh | v2.95.0 | GitHub CLI |
| mcporter | v0.12.2 | MCP 服务配置与调用 |
| undici | 已安装 | Node.js 网络请求/代理支持 |
| yt-dlp | 2026.06.09 | YouTube 视频信息和字幕 |
| twitter-cli | 0.8.5 | Twitter/X 备用 CLI |
| opencli | 1.8.4 | 浏览器登录态后端，支持 Twitter/X、Reddit、小红书等 |
| rdt-cli | 0.4.2 | Reddit 备用 CLI |
| bili-cli | 0.6.2 | B站搜索、热门、排行、视频详情 |
| 小宇宙转录脚本 | 已安装 | 需要 Groq Key 后使用 |

已安装 Agent skill：

- `C:\Users\Administrator\.agents\skills\agent-reach`
- `C:\Users\Administrator\.claude\skills\agent-reach`

关键 PATH：

- `C:\Users\Administrator\.local\bin`
- `C:\Users\Administrator\AppData\Local\Programs\Python\Python312\Scripts`
- `C:\Users\Administrator\scoop\shims`
- `C:\Users\Administrator\AppData\Roaming\Python\Python312\Scripts`

## mcporter 是什么

`mcporter` 是 MCP 工具管理/调用器。它自己不是搜索引擎，而是用来配置和调用 MCP 服务。

当前主要用于接入 Exa 全网语义搜索：

```powershell
mcporter config list
mcporter call 'exa.web_search_exa(query: "关键词", numResults: 5)'
```

配置文件：

```text
C:\Users\Administrator\.mcporter\mcporter.json
```

## 常用命令

Twitter/X：

```powershell
opencli twitter search "关键词" -f yaml
opencli twitter article "推文URL" -f yaml
opencli twitter user-posts "用户名" -f yaml
```

Reddit：

```powershell
opencli reddit search "关键词" -f yaml
opencli reddit read "帖子URL或ID" -f yaml
opencli reddit hot "subreddit名称" -f yaml
```

小红书：

```powershell
opencli xiaohongshu search "关键词" -f yaml
opencli xiaohongshu note "笔记URL" -f yaml
opencli xiaohongshu comments "笔记URL" -f yaml
```

B站：

```powershell
bili search "关键词"
```

YouTube：

```powershell
yt-dlp --dump-json "视频URL"
yt-dlp --write-sub --skip-download "视频URL"
```

GitHub：

```powershell
gh repo view owner/repo
gh search repos "关键词"
```

网页正文：

```powershell
curl "https://r.jina.ai/http://example.com"
```

RSS/Atom：

```powershell
python -c "import feedparser; print(feedparser.parse('RSS_URL').feed.title)"
```

## Cookie 和账号配置

推荐用 Cookie-Editor 导出 Cookie：

1. 在 Chrome 登录目标网站。
2. 安装 Cookie-Editor：https://chromewebstore.google.com/detail/cookie-editor/hlkenndednhfkekhgcdicdfddnkalmdm
3. 打开插件，选择 `Export -> Header String`。
4. 把导出的字符串写入对应命令。

常用配置命令：

```powershell
agent-reach configure twitter-cookies "你的 Cookie"
agent-reach configure xhs-cookies "你的 Cookie"
agent-reach configure --from-browser chrome
agent-reach configure groq-key gsk_xxxxx
agent-reach configure proxy http://user:pass@ip:port
```

GitHub token 失效时：

```powershell
gh auth refresh -h github.com
```

Reddit 备用 CLI 登录：

```powershell
rdt login
```

OpenCLI 验证：

```powershell
opencli doctor
```

## RSS 订阅源从哪里找

常见来源：

| 类型 | 示例 |
| --- | --- |
| 网站/博客 | 网站页脚的 RSS/Atom 图标，或尝试 `/feed`、`/feed.xml`、`/rss.xml`、`/atom.xml` |
| GitHub Releases | `https://github.com/owner/repo/releases.atom` |
| GitHub Commits | `https://github.com/owner/repo/commits/main.atom` |
| YouTube 频道 | `https://www.youtube.com/feeds/videos.xml?channel_id=频道ID` |
| Reddit subreddit | `https://www.reddit.com/r/subreddit/.rss` |
| V2EX | `https://www.v2ex.com/index.xml` |

