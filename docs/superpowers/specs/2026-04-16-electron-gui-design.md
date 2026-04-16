---
name: electron-gui-design
description: Electron desktop GUI for idealista crawler control panel
type: project
---

# Idealista Crawler Electron GUI 设计

## 概述

为 idealista-crawler 项目构建一个 Electron 桌面应用界面，提供设备连接管理、配置编辑、爬虫任务控制等功能。复用现有爬虫代码，UI 作为控制层。

## 技术选型

| 技术 | 用途 |
|------|------|
| Electron 28+ | 主进程，桌面应用框架 |
| React 18 + TypeScript | 渲染进程 UI |
| TailwindCSS | 样式框架 |
| electron-store | 配置持久化 |
| electron-builder | 打包分发 |
| 内置 ADB | Android 设备连接 |

## 项目架构

```
idealista-crawler/
├── electron/                    # Electron 主进程
│   ├── main.ts                  # 主进程入口
│   ├── preload.ts               # IPC 桥接（contextBridge）
│   ├── services/                # 后端服务
│   │   ├── adb.ts               # ADB 设备管理
│   │   ├── crawler.ts           # 爬虫任务调度
│   │   ├── config.ts            # 配置管理（读写 .env / search.config.json）
│   │   └── logger.ts            # 日志流转发
│   └── resources/               # 打包资源
│       └── adb/                 # 内置 ADB 工具（macOS/Windows）
│
├── src/                         # 现有爬虫代码（复用，不做修改）
│   ├── crawler/                 # 爬虫核心模块
│   ├── processor/               # 去水印处理
│   ├── exporter/                # CSV 导出
│   └── types/                   # 类型定义
│
├── ui/                          # Electron 渲染进程（React）
│   ├── src/
│   │   ├── App.tsx              # 主界面布局
│   │   ├── components/          # UI 组件
│   │   │   ├── Sidebar.tsx      # 左侧边栏容器
│   │   │   ├── DevicePanel.tsx  # 设备连接管理
│   │   │   ├── DeviceList.tsx   # 设备列表
│   │   │   ├── ConfigPanel.tsx  # 配置展示面板
│   │   │   ├── ConfigEditModal.tsx # 配置编辑弹窗
│   │   │   ├── TaskPanel.tsx    # 任务控制区
│   │   │   ├── LogPanel.tsx     # 实时日志展示
│   │   │   └── ResultActions.tsx # 结果操作按钮
│   │   ├── hooks/               # React hooks
│   │   │   ├── useDevices.ts    # 设备状态管理
│   │   │   ├── useConfig.ts     # 配置状态管理
│   │   │   ├── useTask.ts       # 任务状态管理
│   │   │   └── useLogStream.ts  # 日志流接收
│   │   └── ipc/                 # IPC API 封装
│   │   │   └── index.ts         # ipcRenderer.invoke 封装
│   │   └── types/               # UI 类型定义
│   │   └── index.css            # TailwindCSS 入口
│   ├── public/
│   │   └── index.html           # HTML 模板
│   ├── package.json             # UI 依赖
│   ├── tsconfig.json            # TypeScript 配置
│   └── tailwind.config.js       # TailwindCSS 配置
│
├── electron-builder.yml         # 打包配置
└── package.json                 # 主项目依赖更新
```

## IPC 通信接口

主进程暴露给渲染进程的 API：

```typescript
// preload.ts - contextBridge.exposeInMainWorld('electron', { ... })

// 设备管理
adb: {
  listDevices(): Promise<DeviceInfo[]>;
  connect(deviceId: string): Promise<boolean>;
  disconnect(): Promise<void>;
}

// 配置管理
config: {
  get(): Promise<FullConfig>;
  update(partial: Partial<FullConfig>): Promise<void>;
  validate(): Promise<{ valid: boolean; errors: string[] }>;
}

// 爬虫任务
crawler: {
  start(deviceId: string, config: FullConfig): Promise<void>;
  stop(): Promise<void>;
  getStatus(): Promise<TaskStatus>;
  onProgress(callback: (progress: ProgressInfo) => void): void;
  onLog(callback: (log: LogEntry) => void): void;
}

// 文件操作
file: {
  openCsvFolder(date: string): Promise<void>;
}
```

**类型定义：**

```typescript
interface DeviceInfo {
  id: string;           // 设备 UDID
  name: string;         // 设备名称
  type: 'emulator' | 'device';
  status: 'connected' | 'offline';
}

interface FullConfig {
  city: string;
  maxResults: number;
  filters: {
    areaMin?: number;
    roomsMin?: number;
  };
  watermarkStrategy: 'seedream' | 'meitu' | 'glm' | 'fixed' | 'opencv';
  seedream: {
    apiKey: string;
    endpointId: string;
    prompt: string;
  };
  meitu: {
    apiKey: string;
    apiSecret: string;
  };
}

interface TaskStatus {
  state: 'idle' | 'connecting' | 'running' | 'completed' | 'error' | 'stopped';
  progress: number;     // 0-100
  message: string;
}

interface ProgressInfo {
  current: number;      // 已爬取数量
  total: number;        // 目标数量
  currentTitle: string; // 当前房源标题
}

interface LogEntry {
  level: 'info' | 'warn' | 'error' | 'debug';
  message: string;
  timestamp: number;
}
```

## UI 组件结构

### App.tsx（主布局）

侧边栏布局：
- 左侧（200px）：设备连接 + 配置展示
- 右侧（flex-1）：任务控制 + 日志

```tsx
<div className="flex h-screen">
  <Sidebar />
  <MainContent />
</div>
```

### Sidebar.tsx

包含 DevicePanel 和 ConfigPanel。

### DevicePanel.tsx

**功能：**
- 显示已检测到的 ADB 设备列表
- 点击设备项选择连接
- 显示当前连接状态

**UI 结构：**
```
┌─ 设备连接 ─────────┐
│ 模拟器              │
│ ○ emulator-5554    │ ← 可点击选择
│ ○ emulator-5556    │
│                    │
│ 真机                │
│ ○ RF8N70XYZ        │
│                    │
│ 当前: 未连接        │
│ [刷新设备列表]      │
└────────────────────┘
```

### ConfigPanel.tsx

**功能：**
- 展示当前配置摘要
- 点击各区块弹出编辑弹窗

**UI 结构：**
```
┌─ 爬虫配置 ─────────┐
│ 城市: Milano       │ [编辑]
│ 数量: 10           │
└────────────────────┘

┌─ 筛选条件 ─────────┐
│ 面积: ≥20m²        │ [编辑]
│ 房间: ≥1           │
└────────────────────┘

┌─ 去水印策略 ───────┐
│ seedream           │ [编辑]
└────────────────────┘

┌─ API Keys ────────┐
│ DOUBAO: 已配置     │ [编辑]
│ MEITU: 未配置      │
└────────────────────┘
```

### ConfigEditModal.tsx

**功能：**
- 标签页切换编辑不同配置
- 表单验证
- 保存更新配置

**标签页结构：**

| 标签页 | 字段 | 输入类型 |
|--------|------|----------|
| 爬虫配置 | 城市 | 文本输入 |
| 爬虫配置 | 最大数量 | 数字输入 |
| 筛选条件 | 面积最小值 | 数字输入（可选） |
| 筛选条件 | 房间数最小值 | 数字输入（可选） |
| 去水印策略 | 策略选择 | 下拉选择（seedream/meitu/glm/fixed/opencv） |
| 去水印策略 | Seedream 提示词 | 文本输入（仅 seedream 时显示） |
| API Keys | DOUBAO_API_KEY | 密码输入（可切换显示） |
| API Keys | DOUBAO_ENDPOINT_ID | 文本输入 |
| API Keys | MEITU_API_KEY | 密码输入 |
| API Keys | MEITU_API_SECRET | 密码输入 |

### TaskPanel.tsx

**功能：**
- 开始/停止爬取按钮
- 显示任务进度
- 显示任务状态

**UI 结构：**
```
┌─ 任务控制 ─────────────────────┐
│                               │
│ [▶ 开始爬取]  [⏹ 停止]        │
│                               │
│ 状态: 就绪                     │
│ 进度: 0 / 10                   │
│                               │
│ 当前房源: -                    │
│                               │
└───────────────────────────────┘
```

### LogPanel.tsx

**功能：**
- 实时滚动显示日志
- 不同级别颜色区分
- 自动滚动到底部

**样式：**
- 深色背景（#1e1e1e）
- INFO：默认灰色
- WARN：黄色
- ERROR：红色
- DEBUG：浅灰色

### ResultActions.tsx

**功能：**
- 任务完成后显示
- 按钮：打开 CSV 文件夹

## 爬虫任务执行流程

```
用户点击"开始"
    ↓
渲染进程调用 crawler.start(deviceId, config)
    ↓
主进程验证设备连接状态
    ↓
主进程验证配置有效性
    ↓
创建爬虫任务实例
    ↓
调用 src/crawler/index.ts runCrawl()
    ↓
监听 logger 输出，转发到渲染进程
    ↓
渲染进程 LogPanel 显示日志
    ↓
任务完成，更新状态为 completed
    ↓
显示"打开 CSV 文件夹"按钮
```

**任务状态机：**

| 状态 | 描述 | 允许操作 |
|------|------|----------|
| idle | 就绪 | 开始 |
| connecting | 连接设备 | 无 |
| running | 爬取进行中 | 停止 |
| completed | 完成 | 开始、打开文件夹 |
| error | 失败 | 开始 |
| stopped | 用户停止 | 开始 |

## 配置管理

**配置来源：**

| 配置项 | 来源 |
|--------|------|
| 城市、数量、筛选条件 | `config/search.config.json` |
| 去水印策略 | `src/processor/watermark-config.ts` 默认值 |
| API Keys | `.env` 文件 |

**编辑保存逻辑：**
- 爬虫配置 → 更新 `config/search.config.json`
- API Keys → 更新 `.env` 文件
- 去水印策略 → 更新 `watermark-config.ts` 默认值（或存储到 electron-store）

**验证规则：**
- 城市：必填
- 最大数量：必填，≥ 1
- 选择 seedream 策略时：DOUBAO_API_KEY 和 DOUBAO_ENDPOINT_ID 必填
- 选择 meitu 策略时：MEITU_API_KEY 和 MEITU_API_SECRET 必填

## 打包配置

**目标平台：**
- macOS：`.dmg`
- Windows：`.exe`（NSIS 安装包）

**electron-builder.yml：**

```yaml
appId: com.idealista-crawler
productName: Idealista Crawler

files:
  - dist/**/*
  - ui/dist/**/*
  - src/**/*
  - config/**/*
  - node_modules/**/*

extraResources:
  - electron/resources/adb/**/*

mac:
  category: public.app-category.utilities
  target: dmg

win:
  target: nsis

nsis:
  oneClick: false
  allowToChangeInstallationDirectory: true
```

**内置 ADB：**
- macOS：`electron/resources/adb/mac/adb`
- Windows：`electron/resources/adb/win/adb.exe` + `AdbWinApi.dll`
- 主进程启动时检测平台，设置 ADB 路径

## 文件清单

| 文件 | 操作 |
|------|------|
| `electron/main.ts` | 新建 |
| `electron/preload.ts` | 新建 |
| `electron/services/*.ts` | 新建（4个文件） |
| `electron/resources/adb/*` | 新建（ADB 二进制） |
| `ui/src/App.tsx` | 新建 |
| `ui/src/components/*.tsx` | 新建（8个文件） |
| `ui/src/hooks/*.ts` | 新建（4个文件） |
| `ui/src/ipc/index.ts` | 新建 |
| `ui/package.json` | 新建 |
| `ui/tailwind.config.js` | 新建 |
| `electron-builder.yml` | 新建 |
| `package.json` | 修改（添加 Electron 依赖和脚本） |