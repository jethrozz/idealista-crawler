# GLM-4.6V 水印检测集成设计文档

## 背景

当前水印检测使用 OpenCV 颜色检测（针对 `#969796` 灰色），存在以下问题：
- **漏检**：水印与家具/复杂背景重叠时检测不到
- **误检**：灰色家具（如沙发）被错误识别为水印

GLM-4.6V 视觉大模型能更好地理解图像语义，区分"水印文字"和"家具物体"。

## 架构设计

### 文件结构

```
src/processor/
├── watermark.ts              # 现有文件，保持不变（OpenCV 策略）
├── watermark-glm.ts          # 新文件，GLM 检测策略
├── watermark-unified.ts      # 新文件，统一入口，策略调度
├── watermark-config.ts       # 新文件，配置项
└── test-watermark-glm.ts     # 新文件，本地测试方法
```

### 数据流

```
输入图片 → watermark-unified.ts
                ↓
        根据配置选择策略
                ↓
    ┌───────────────────────────┐
    │                           │
    ↓                           ↓
GLM检测成功              GLM失败/OpenCV模式
    ↓                           ↓
返回坐标列表              调用 OpenCV 检测
    ↓                           ↓
    └───────────────────────────┘
                ↓
        OpenCV Inpainting 修复
                ↓
            输出图片
```

## GLM API 调用

### API 请求

```typescript
POST https://open.bigmodel.cn/api/paas/v4/chat/completions
Headers:
  Authorization: Bearer ${ZHIPU_API_KEY}
  Content-Type: application/json

Body:
{
  model: "glm-4.6v-flash",
  messages: [{
    role: "user",
    content: [
      { type: "image_url", image_url: { url: base64_image } },
      { type: "text", text: prompt }
    ]
  }]
}
```

### Prompt 设计

```
这是一张房产截图，请检测图片中所有水印的位置。

水印包括：
1. "idealista" 灰色文字水印 - 通常在图片中间区域
2. 其他可能的水印 - 可能出现在四个角落（左上、右上、左下、右下）

请以 JSON 数组格式返回所有水印区域的坐标：
[{"x": 100, "y": 50, "width": 200, "height": 30}, ...]

如果没有检测到水印，返回空数组：[]

只返回 JSON，不要其他解释。
```

### 响应解析

- 提取返回的 JSON 数组
- 校验坐标是否在图片范围内（越界自动裁剪）
- 解析失败时抛出错误，触发 OpenCV 兜底

## 配置项

```typescript
export interface WatermarkConfig {
  // 检测策略
  detectionStrategy: 'glm' | 'opencv' | 'glm-fallback-opencv';

  // GLM 配置
  glm: {
    model: 'glm-4.6v-flash' | 'glm-4.6v';
    apiKey: string;  // 从环境变量 ZHIPU_API_KEY 读取
    timeout: number; // API 调用超时，默认 30000ms
  };

  // 修复策略
  inpaintMethod: 'telea' | 'ns' | 'blur';
  inpaintRadius: number; // 默认 5
}
```

### 策略说明

- `glm` - 只用 GLM 大模型检测，失败则报错
- `opencv` - 只用现有 OpenCV 颜色检测
- `glm-fallback-opencv` - GLM 优先，失败时回退 OpenCV（默认推荐）

### 环境变量

```bash
# GLM API Key（可复用现有的 MIDSCENE_MODEL_API_KEY 或单独配置）
ZHIPU_API_KEY=your-api-key
```

## OpenCV 修复策略扩展

现有代码只用 `cv.INPAINT_TELEA`，新增配置支持：

```typescript
export type InpaintMethod = 'telea' | 'ns' | 'blur';

export async function inpaintRegion(
  imagePath: string,
  regions: WatermarkRegion[],
  outputPath: string,
  method: InpaintMethod,
  radius: number
): Promise<void>;
```

### 方法说明

- `telea` - cv.INPAINT_TELEA（现有，速度快）
- `ns` - cv.INPAINT_NS（Navier-Stokes，效果更平滑但慢）
- `blur` - 高斯模糊处理（简单，适合小区域）

## 错误处理

| 错误类型 | 处理方式 |
|---------|---------|
| API_KEY 无效 | 抛错，fallback 到 OpenCV |
| 网络超时 | 抛错，fallback 到 OpenCV |
| 返回格式无效（非 JSON） | 抛错，fallback 到 OpenCV |
| 坐标越界 | 自动裁剪到图片范围内 |
| 返回空数组 | 认为无水印，跳过处理 |

## 本地测试方法

```typescript
// src/test-watermark-glm.ts

async function testGLMDetection(imagePath: string, compare?: boolean) {
  // 1. GLM 检测
  const glmRegions = await detectWatermarksWithGLM(imagePath);
  console.log('GLM 检测结果:', glmRegions);

  // 2. 对比 OpenCV（可选）
  if (compare) {
    const opencvRegions = await detectIdealistaWatermarks(imagePath);
    console.log('OpenCV 检测结果:', opencvRegions);
  }
}
```

### 使用方式

```bash
# 单独测试 GLM
npx ts-node src/test-watermark-glm.ts ./tests/fixtures/04.png

# 对比 GLM 和 OpenCV
npx ts-node src/test-watermark-glm.ts ./tests/fixtures/04.png --compare
```

## 测试计划

新增测试文件 `tests/processor/watermark-glm.test.ts`：

- GLM API 调用成功返回坐标
- GLM API 失败时 fallback 到 OpenCV
- 坐标越界自动修正
- 返回空数组时跳过处理
- 多水印区域检测
- 不同 inpaintMethod 效果对比

## 实现优先级

1. `watermark-config.ts` - 配置定义
2. `watermark-glm.ts` - GLM API 调用与检测逻辑
3. `watermark-unified.ts` - 统一入口与策略调度
4. 扩展 `watermark.ts` inpaint 方法
5. `test-watermark-glm.ts` - 本地测试方法
6. 单元测试