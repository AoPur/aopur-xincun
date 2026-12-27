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

构建生产版本：

```bash
npm run build
```

## GitHub Pages 部署

推送到 `main` 分支后，GitHub Actions 会自动构建并发布到：

https://aopur.github.io/aopur-xincun/

首次部署前，请在仓库 **Settings → Pages → Build and deployment** 中将 **Source** 设为 **GitHub Actions**。
