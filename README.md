# 从零搭建免费博客：Hugo + GitHub Pages + PagesCMS

> **当前架构说明（已更新）**：网站首页是摄影作品集（`/`），博客放在 `/posts/`。
> 首页包含 Hero 大图、瀑布流画廊（分类筛选 + 灯箱）、关于、联系，以及底部的「文字随笔」博客入口区。
> 博客文章由 PagesCMS 后台管理，发文流程见下方「第五部分」。
> 想换成自己的照片：编辑 `static/js/photo.js` 顶部的 `photos` 数组，并把照片放进 `static/images/`。
> Hero 背景图在 `static/css/style.css` 的 `.photo-hero-bg` 中修改。

这套方案的特点：**完全免费**、**静态网站高速访问**、**浏览器后台可视化发文**、**保存后自动部署**。

原理很简单：Hugo 把 Markdown 文章编译成静态网页 → GitHub Pages 免费托管这些网页 → PagesCMS 提供一个类似 WordPress 的后台，让你在浏览器里写文章 → 保存后自动提交到 GitHub，触发自动构建发布。

---

## 第一部分：准备 GitHub 仓库（约 5 分钟）

### 1. 注册 GitHub 账号

打开 [github.com](https://github.com/signup) 注册。已有账号可跳过。

### 2. 新建仓库

点击右上角 `+` → `New repository`，按下面填写：

| 项目 | 填写内容 |
|------|----------|
| Repository name | `你的用户名.github.io`（**必须完全一致**，例如 `zhangsan.github.io`） |
| Description | 随便写，如 `我的博客` |
| Public / Private | 选 **Public**（公开） |
| Initialize this repository | **不要**勾选任何选项，保持空仓库 |

点击 `Create repository`。

> 仓库名必须是 `用户名.github.io`，这样 GitHub 才会把它当作个人主页站点，访问地址就是 `https://用户名.github.io`。

---

## 第二部分：把项目上传到仓库（约 5 分钟）

本文件夹（`my-blog`）已经是一套完整的 Hugo 站点，包含：

| 文件 | 作用 |
|------|------|
| `hugo.toml` | 站点配置（标题、作者、网址等） |
| `layouts/` | 页面模板（自制极简主题，无需额外下载） |
| `static/css/style.css` | 网站样式 |
| `content/posts/` | 文章目录，示例文章已备好 |
| `.pages.config.yml` | PagesCMS 后台配置（已按教程适配好） |
| `.github/workflows/deploy.yml` | 自动构建发布的工作流 |

### 1. 先改两个地方

打开 `hugo.toml`，把这两行改成你自己的：

```toml
baseURL = "https://YOUR_GITHUB_USERNAME.github.io/"   # 改成你的用户名
title = "我的博客"                                     # 改成站点名称
```

同时把 `[params]` 里的 `description` 和 `author` 改成你的信息。

### 2. 上传代码

在电脑上打开终端，进入本文件夹后执行（把 `你的用户名` 换成实际的）：

```bash
cd my-blog
git init
git remote add origin https://github.com/你的用户名/你的用户名.github.io.git
git add .
git commit -m "初始化博客"
git branch -M main
git push -u origin main
```

> 如果 `git push` 要求输入密码：GitHub 已不支持账号密码推送，需要创建 Personal Access Token（个人访问令牌）。在 GitHub → Settings → Developer settings → Personal access tokens → Generate new token，勾选 `repo` 权限，把生成的 token 当作密码粘贴即可。也可以用 [GitHub Desktop](https://desktop.github.com/) 图形化工具推送，更省心。

如果你不想装 Git，也可以在 GitHub 仓库页面点 `Add file` → `Upload files`，把本文件夹里的文件（包括 `.github`、`.pages.config.yml` 等隐藏文件夹）全部拖进去，然后 `Commit changes`。

---

## 第三部分：开启自动部署（约 3 分钟）

1. 打开你的 GitHub 仓库，进入 **Settings** → 左侧 **Pages**。
2. 在 **Build and deployment** → **Source** 下拉框中选择 **GitHub Actions**。
3. 因为项目里已经放好了 `.github/workflows/deploy.yml`，工作流会自动生效。进入 **Actions** 标签页，可以看到名为 `Deploy Hugo site to Pages` 的任务正在运行。
4. 等 1–2 分钟，任务显示绿色对勾即部署成功。打开 `https://你的用户名.github.io` 就能看到网站了。

> 以后每次文章有改动，Actions 都会自动跑一次，网站随之更新，无需手动操作。

---

## 第四部分：配置 PagesCMS 后台（约 5 分钟）

1. 打开 [https://app.pagescms.org](https://app.pagescms.org)，点击 **Sign in with GitHub**，授权。
2. 选择你刚才创建的 `用户名.github.io` 仓库。
3. PagesCMS 会自动读取仓库根目录的 `.pages.config.yml`。确认后台能看到「博客文章」这个栏目，且有 **Add an entry** 按钮。
   - 如果没有自动识别，点击界面上的 **Edit config**，把本项目中 `.pages.config.yml` 的内容复制粘贴进去保存。
4. 配置完成。以后就可以完全在浏览器里管理网站，不用再碰命令行。

> 配置文件里已经设置好了：文章存放在 `content/posts`，图片上传到 `static/images` 并以 `/images` 路径访问，字段包含标题、日期、草稿、摘要、标签、正文。想加字段可以直接改这个文件。

---

## 第五部分：日常发文流程

1. 打开 [https://app.pagescms.org](https://app.pagescms.org)，用 GitHub 账号登录，选择你的仓库。
2. 点击 **Add an entry** 新建文章，填写：
   - **标题**、**发布日期**、**是否草稿**、**摘要**、**标签**
   - **正文**：用 Markdown 语法书写（不支持所见即所得）。建议先在记事本里写好，再粘贴进来。
3. 图片直接拖进正文编辑区，会自动上传到 `static/images` 目录。
4. 点击 **Save**。PagesCMS 会自动提交 Markdown 文件到 GitHub，触发自动部署。
5. 等 1–2 分钟，刷新网站即可看到新文章。草稿（`draft: true`）不会发布。

Markdown 常用语法：

```markdown
# 一级标题
## 二级标题
**加粗文字**    *斜体文字*
[链接文字](https://example.com)
- 列表项
> 引用文字
![图片描述](/images/xxx.png)
```

---

## 本地预览（可选）

如果想在发布前本地看看效果，需要安装 Hugo，然后在本文件夹运行：

```bash
hugo server
```

浏览器打开 `http://localhost:1313` 即可实时预览。修改文件后页面会自动刷新。

---

## 常见问题

**Q：网站打开是 404？**
确认仓库名是 `用户名.github.io`，且 Settings → Pages → Source 已选 GitHub Actions，Actions 里最后一次任务成功。刚推送完需要等 1–2 分钟。

**Q：文章改了但网站没更新？**
去 Actions 标签页看任务是否失败。常见原因是 Markdown 头部格式写错——不过用 PagesCMS 发文就不会有这个问题。

**Q：想换成自己的域名？**
在仓库根目录新建 `static/CNAME` 文件，内容为你的域名（如 `blog.example.com`），再到域名服务商处添加一条 CNAME 解析记录指向 `用户名.github.io`。还要把 `hugo.toml` 的 `baseURL` 改成 `https://blog.example.com/`。

**Q：完全免费吗？**
是的。GitHub Pages、GitHub Actions（公开仓库）、PagesCMS 对个人使用都免费。

---

## 参考

- 原文：[使用 PagesCMS 和 GitHub 打造免费 CMS 网站 - 月光博客](https://www.williamlong.info/archives/7562.html)
- [Hugo 文档](https://gohugo.io/documentation/)
- [PagesCMS 官网](https://pagescms.org/)
