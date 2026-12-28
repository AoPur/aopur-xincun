# AoPur 新手村

一个面向算法新手的在线评测系统前端原型，使用 React、TypeScript 和 Vite 构建。

## 功能

- 首页概览、每日任务和个人进度
- 题库搜索与难度筛选
- 题目详情与提交代码弹窗
- 提交记录和排行榜
- 响应式桌面与移动端布局

## 本地运行

```bash
npm install
npm run dev
```

复制 `.env.example` 为 `.env.local`，填入 Supabase 的 Project URL 和 publishable key，才能使用真实注册/登录：

```env
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=sb_publishable_your_key
```

在 Supabase **Authentication → URL Configuration** 中设置 Site URL 为 `https://aopur.github.io/aopur-xincun`，并添加 Redirect URL `https://aopur.github.io/aopur-xincun/**`。

## 实时排行榜数据库设置

在 Supabase **SQL Editor** 中运行 [`supabase/migrations/20261228000000_live_leaderboard.sql`](supabase/migrations/20261228000000_live_leaderboard.sql)。它会建立用户公开昵称、通过题目记录和实时排行榜所需的只读策略；不会删除或改动真实账号。公开客户端不能写入通过记录，只有可信的判题服务（使用 service role 的服务器端）才能记录 AC。当前网站还没有判题服务，因此榜单初始为空，代码提交不会被错误显示为 AC。

构建生产版本：

```bash
npm run build
```

## GitHub Pages 部署

推送到 `main` 分支后，GitHub Actions 会自动构建并发布到：

https://aopur.github.io/aopur-xincun/

首次部署前，请在仓库 **Settings → Pages → Build and deployment** 中将 **Source** 设为 **GitHub Actions**。

GitHub Pages 构建需要在仓库 **Settings → Secrets and variables → Actions → Variables** 中添加 `VITE_SUPABASE_URL` 和 `VITE_SUPABASE_ANON_KEY` 两个 Actions Variables。publishable key 是面向浏览器的公开密钥；不要在客户端使用 `sb_secret_` 密钥。
