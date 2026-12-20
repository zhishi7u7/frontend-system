# 前端系统

本仓库收集了一组前端演示页面，重点是一个复刻自 [Platane/snk](https://github.com/Platane/snk) 的「贪吃蛇吃英文字母」动画。

## 贪吃蛇像素字动画（随机版）

`random-word-snake.html` 是主入口，直接用浏览器打开即可（需与 `random-word-snake.js` 放在同一目录）。

演示动画（HAPPY，含闪烁前导与吃格全程）：

![贪吃蛇吃字母演示](random-word-snake-demo.gif)

效果：
- 每次打开随机挑选一个英文单词并转成大写，当前词库：HAPPY、WANGSHUAI、LONGJIANG、YUANCHENG、CHANPIN、HEIHE、HAERBIN。
- 开始前整词明暗闪烁 3 次（约 3 秒），随后蛇从起点出发。
- 蛇身 4 节，沿求解器算出的路线游动，按颜色从浅到深逐格吃掉字母；吃完后回到起点循环。
- 无底部进度条；路径规划、自碰撞检查、绕网格边缘行走均移植自 Platane/snk。

地址栏参数：
- `?word=happy` 指定单词（可选上面任一单词）。
- `?seed=42` 指定随机种子，便于复现同一条路线。
- 例如：`random-word-snake.html?word=haerbin&seed=42`。

## 固定版

`happy-snake.html` / `happy-snake.svg` 是早期固定路线版本（只显示 HAPPY，路线写死在 SVG 里），作为对照保留。

## 其他页面

- `glass-nav-demo.html` / `glass-nav.css` / `glass-nav.js`：毛玻璃导航栏演示。
- `index.html`、`resume-demo.html`、`resume-cyanotype.html`、`resume-distill.html`：简历 / 主页演示页面。
- `resume.pdf`：简历 PDF。
- `random-word-snake-demo.gif`：演示动画（30 帧，覆盖闪烁与吃格全程）。
- `random-word-snake-preview.png`、`happy-snake-preview.png`：动画预览截图。

## 说明

动画为纯前端实现：生成器在浏览器里用 JavaScript 现场计算蛇的路线并输出 SVG + CSS 关键帧，不依赖任何后端服务或第三方密钥。