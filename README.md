# 夏秋茶智能管理系统

Vue 3 前端与 Express 后端组成的茶园监测、历史数据、设备管理和数字孪生演示系统。

本次真实 PCB 接入、架构调整和质量体系说明见 [PROJECT_OPTIMIZATION.md](./PROJECT_OPTIMIZATION.md)，企业测试结论见 [TEST_REPORT.md](./TEST_REPORT.md)。

## 运行要求

- Node.js 22+
- MySQL 8+
- Redis 6+（不可用时历史查询会绕过缓存继续运行）

## 首次启动

```bash
npm install
npm --prefix backend install
copy backend\.env.example backend\.env
copy .env.example .env
```

编辑 `backend/.env`，至少配置 MySQL、`DEFAULT_ADMIN_PASSWORD` 和 `FUSION_RESULTS_DIR`。管理员密码首次建库时必须不少于 12 位。编辑根目录 `.env` 可配置前端 API 地址、超时时间和开发代理。后端启动时会创建缺失的基础表，并按 `backend/migrations` 中的顺序执行尚未应用的增量迁移。

分别启动后端和前端：

```bash
npm run backend:dev
npm run dev
```

前端默认地址为 `http://127.0.0.1:5173`，后端默认监听 `http://127.0.0.1:3001`。

## 数据模式

- 新浏览器默认使用真实模式，只有用户主动开启演示模式后才生成本地演示数据。
- 演示模式：浏览器生成的实时监测和数字孪生数据仅用于界面演示，不会自动写入历史数据库。
- 真实模式：关闭系统设置中的演示模式后，数字孪生接口失败会直接显示失败，不会静默伪装成真实结果。
- 业务中台：演示模式使用独立的浏览器演示缓存；真实模式登录后从 `platform_business_state` 读取，管理员和研究人员的修改会延迟保存到后端，游客只读。
- 业务状态保存带版本校验；如果其他用户已经更新，当前修改会停止自动重试并提示刷新，避免静默覆盖。
- 模拟历史入库：仅在后端设置 `ALLOW_MOCK_HISTORY=true`，且前端处于演示模式并由研究人员或管理员手动触发时允许。
- 真实传感器支持两种接入方式：后端按 `SENSOR_PULL_URL` 主动拉取，或设备网关向 `POST /api/history/sensor-ingest` 主动推送。推送接口必须配置 `SENSOR_INGEST_API_KEY` 或 `SENSOR_INGEST_API_KEYS`，不能匿名写库。

公开注册账号固定为游客。研究人员与管理员权限只能由管理员在用户管理页面授予。

## 工程检查

```bash
npm run test:smoke
npm run check
npm run check:all
```

`npm run test:smoke` 会执行结构审计、生产构建、后端健康与串口关键链路测试，并用生产预览验证登录页。`npm run check` 会依次执行结构审计、前端静态检查、类型检查、单元测试、生产构建和后端测试。`npm run check:all` 还会使用生产预览服务执行完整端到端测试。生产构建会先清理 `dist`，避免旧哈希文件累积。

原始 GLB 模型仅保存在本地 `model-sources` 工作目录，不进入版本控制和部署产物；浏览器只加载 `public/assets/tea-tree-single.glb`。需要重新生成运行时模型时，按 `model-sources/README.md` 执行。

## 运行状态探针

- `GET /health`：只表示 API 进程可响应，可用于存活探针。
- `GET /ready`：检查 MySQL 和 Redis。MySQL 不可用时返回 503；Redis 不可用时标记为 `degraded`，但不阻断历史数据主流程。
- 每个响应都包含 `X-Request-Id`，服务日志使用相同编号，可用于定位一次请求的完整链路。

生产环境应由进程管理器托管后端并在退出前发送 `SIGTERM`，服务会停止接收新请求，再关闭 MySQL 与 Redis 连接。不要把根目录或 `backend` 目录中的 `.env` 提交到版本库。

数据库迁移文件一旦应用不得修改文件名或内容；需要变更时新增更高序号的迁移文件，并在发布前使用备份数据库演练回滚方案。

## 数据写入语义

- `source: current`：写入前端当前监测快照，要求记录时间不超过 24 小时。
- `source: sensor`：只从后端配置的实时传感器地址采集；未配置时返回 503，不生成替代数据。
- `source: mock`：仅当 `ALLOW_MOCK_HISTORY=true` 时允许，并且仍需要研究人员或管理员权限。
- 历史记录会校验节点编码、真实日期、记录时间及温度、湿度、CO2、光照、降雨、风速的合理范围。
- 历史写入支持批量事务和幂等键：传感器提供 `ingestKey`/`eventId` 时按设备、节点和事件去重；未提供时按设备、节点和记录时间生成稳定键，重复重试不会产生重复历史。
- 历史入库成功后会把最新一条环境数据同步到 `platform_devices.payload.latestSensorData`，设备详情历史直接从历史表读取，避免设备档案与历史数据脱节。
- 设备控制命令会写入 `platform_device_commands`，并按 `queued → dispatched → completed/failed` 记录生命周期；配置 `DEVICE_COMMAND_URL` 后由后端投递到设备网关，未配置时不会伪造为已执行。
- 设置 `SENSOR_COLLECT_INTERVAL_MS`（至少 1000 毫秒）可启动服务端定时采集；`0` 表示手动采集。采集器会阻止任务重叠，记录最近成功、失败和跳过次数，并在服务退出时停止调度。

## 传感器主动上传

设备或边缘网关向以下接口发送 JSON，密钥放在 `X-Sensor-Api-Key` 请求头，也可以使用 `Authorization: Bearer <key>`：

```text
POST /api/history/sensor-ingest
Content-Type: application/json
X-Sensor-Api-Key: <backend/.env 中的 SENSOR_INGEST_API_KEY>
```

接口接受单条记录、记录数组或 `{ "records": [...] }`。推荐每条记录提供稳定的 `eventId`，设备重试相同事件时不会重复写入：

```json
{
  "records": [
    {
      "nodeCode": "TEA-A-01",
      "nodeName": "A区环境监测节点",
      "deviceId": "sensor-gateway-01",
      "eventId": "TEA-A-01-20260805-160001",
      "recordedAt": "2026-08-05T08:00:01.000Z",
      "temperature": 24.6,
      "humidity": 68.2,
      "co2": 526,
      "o2": 20.8,
      "illumination": 4300,
      "soilMoisture": 57.1,
      "rainfall": 0,
      "windSpeed": 1.7
    }
  ]
}
```

`nodeCode`、采集时间、温度、湿度、CO2 和光照为必填项；氧气、土壤湿度、降雨和风速可选。单次批量上限由 `SENSOR_PUSH_BATCH_LIMIT` 控制，默认 100 条。历史页面在真实模式下会自动检测新增记录并刷新，数据库同时更新对应设备的在线状态和最新传感数据。

## 9600 波特率串口 PCB 接入

后端可以直接读取串口通讯 PCB，把冠层 PCB 与根区 PCB 的数据合并后写入历史数据库，首页和数据大屏在真实模式下每 3 秒自动刷新。先在 `backend/.env` 中配置实际串口号：

```env
SENSOR_SERIAL_PORT=COM5
SENSOR_SERIAL_BAUD_RATE=9600
SENSOR_SERIAL_NODE_CODE=TEA-PCB-01
SENSOR_SERIAL_NODE_NAME=茶树冠层与根区监测节点
SENSOR_SERIAL_SOURCE_DEVICE=serial-gateway-pcb-01
```

串口采用 UTF-8 文本、每行一帧，行尾使用 `\r\n` 或 `\n`。支持组合 JSON：

```json
{"eventId":"frame-001","canopy":{"temp":24.6,"hum":68.2,"co2":526,"o2":20.8,"lux":4300},"root":{"soilMoisture":57.1}}
```

也支持 SSCOM 中常见的键值帧：

```text
TEMP=24.6,HUM=68.2,CO2=526,O2=20.8,LIGHT=4300,SOIL=57.1,RAIN=0,WIND=1.7
```

温度、湿度、CO2 和光照是形成一条监测记录所需的冠层字段；根区 PCB 可以单独发送 `SOIL=57.1`，后端会在短时间内与冠层帧合并，较晚到达时则用于下一条冠层记录。可选字段默认只在 60 秒内复用，避免根区设备离线后持续展示陈旧数值；可通过 `SENSOR_SERIAL_OPTIONAL_MAX_AGE_MS` 调整。串口断开后会自动重连，登录后可通过 `GET /api/history/collector-status` 查看 `serial` 连接、接收和入库状态。

Windows 的同一个 COM 口通常只能由一个程序占用。使用后端正式采集前应关闭 SSCOM 对该串口的连接；需要调试原始帧时再停止后端并打开 SSCOM。

## 数字孪生模型接口

数字孪生页面可导入 JSON 模型包。除鲜叶生长预测外，模型可通过 `appearanceModels` 输出冠幅、株高、叶密度、叶色、胁迫和下垂度，通过 `appearanceMapping` 将计算结果映射为场景参数，并通过 `plotTreatments` 为各地块配置处理编号、名称和模型特征。可直接使用 `public/examples/tea-growth-appearance-model.json` 联调。

场景默认把茶树分配给最近的地块坐标；真实地块数据也可提供 `sceneRegion`，使用 `rows`、`columns` 或 `minX`、`maxX`、`minZ`、`maxZ` 明确限定处理区域。

## 部署边界

- `/api/history` 和 `/api/fusion` 均要求有效登录会话。
- 历史写入仅允许研究人员和管理员，清空操作仅允许管理员。
- Fusion 文件只能读取 `FUSION_RESULTS_DIR` 及其子目录中的 CSV 和图片。
- 前端使用 History API 路由，生产服务器需要把未知页面回退到 `index.html`，并把 `/api` 反向代理到后端。
- 数字孪生后端输出与浏览器导入模型共用外形映射协议；真实模式下接口失败不会回退到演示数据。

## 当前结构边界

后端已经按配置、应用工厂、进程启动、路由、中间件、领域服务和数据校验分层。前端新增功能应优先放入 `src/components`、`src/composables`、`src/domain` 与 `src/api`，页面文件只负责布局和流程编排。

现有 `Device.vue`、`Home.vue`、`Knowledge.vue` 和 `DataScreen.vue` 仍是较大的历史页面。它们当前功能稳定，但后续新增功能前应按业务区域逐步拆成组件与组合式函数，并为拆出的逻辑补单元测试，避免继续扩大单文件职责。
