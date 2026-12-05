# 雾港：断电行动 · 全栈 Monorepo

基于 [chencheng666/mist-harbor](https://github.com/chencheng666/mist-harbor)（单文件离线 Three.js FPS）重新实现的全栈 TypeScript 项目：前端用 React + React Three Fiber 做成可玩的第一人称射击移植版，后端用 NestJS 提供会话与战绩排行榜，前后端通过共享 Zod schema 校验数据。

## 技术栈

| 层 | 技术 |
| --- | --- |
| Monorepo | pnpm workspaces + TypeScript project references |
| 共享层 | Zod schema + 类型推断（`@mist-harbor/shared`） |
| 前端 | React 18 + Vite + React Three Fiber + Three.js + Zod |
| 后端 | NestJS 10 + ZodValidationPipe（内存数据存储） |

## 目录结构

```
.
├── apps/
│   ├── web/                 React 前端（可玩游戏）
│   │   └── src/
│   │       ├── api/         Zod 校验的 API 客户端
│   │       ├── components/  HUD / 标题 / 暂停 / 结算 / 排行榜 / 触屏控件
│   │       └── game/        引擎：世界、敌人 AI、武器、特效、音效、输入
│   └── server/              NestJS 后端
│       └── src/
│           ├── common/      ZodValidationPipe
│           ├── session/     玩家会话
│           └── leaderboard/ 战绩提交与排行榜
└── packages/shared/         前后端共用的 Zod schema 与类型
```

## 快速开始

要求 Node.js ≥ 20、pnpm ≥ 9。

```bash
pnpm install
pnpm approve-builds --all   # 首次安装若提示未批准的构建脚本
pnpm build                  # 构建 shared → server → web
pnpm dev                    # 并行启动后端(3000)、前端(5173)、shared watch
```

打开 http://localhost:5173 。前端通过 Vite 代理把 `/api` 转发到 `http://localhost:3000`；也可设置 `VITE_API_URL` 指向其他后端地址。

单独运行：

```bash
pnpm dev:server   # NestJS，默认 :3000
pnpm dev:web      # Vite，默认 :5173
pnpm test         # 后端单元测试
pnpm typecheck    # 各包类型检查
```

## 操作

| 按键 | 操作 |
| --- | --- |
| W / A / S / D | 移动 |
| 鼠标 | 视角（点击画面锁定指针） |
| 左键 / Enter | 连续射击 |
| 右键 / Q | 瞄准 |
| R | 换弹 |
| F | 枪灯 |
| Shift / Space / C | 冲刺 / 跳跃 / 蹲伏 |
| 按住 E | 关闭信标、补给、撤离 |
| Esc / P | 暂停 |

任务：关闭 A / B / C 三座橙色信标，然后进入东侧蓝色撤离区并按住 E 撤离。触屏设备显示虚拟摇杆与操作按钮。

## API

所有接口前缀 `/api`，CORS 已开启。

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/api/health` | 健康检查 |
| POST | `/api/sessions` | 创建会话 `{ playerName }` |
| GET | `/api/sessions/:id` | 查询会话 |
| POST | `/api/scores` | 提交战绩（会话 + 结算数据，Zod 校验） |
| GET | `/api/leaderboard?limit=20&sort=time` | 排行榜（`time` / `accuracy` / `kills`） |

排行榜只收录完成撤离的任务，按用时升序 / 命中率降序 / 击毁数降序排列。数据存储为进程内内存，重启后清空。

## 与原项目的关系

原项目是浏览器内程序化生成的单文件游戏。本项目保留了核心玩法（移动/碰撞/射击/猛兽/三信标/撤离/结算）与视觉主题，但用模块化的 TypeScript 重写，并新增了前后端数据链路。美术、地形、阴影与后处理做了面向 React Three Fiber 的简化，未逐行移植原项目的着色器实现。
