# 项目优化说明

更新日期：2026-08-21

## 1. 优化目标

本次优化将原有茶园管理演示项目提升为可接入真实 PCB 监测设备的数据平台，重点解决以下问题：

- 打通茶树冠层 PCB、根区 PCB、无线网关 PCB、串口通讯 PCB 与平台之间的数据链路。
- 支持 Windows 环境下 9600 波特率串口实时采集。
- 让首页、数据大屏、历史记录和设备状态使用同一套真实数据源。
- 提升启动流程、数据新鲜度、并发请求和异常处理的可靠性。
- 建立结构审计、冒烟测试、单元测试、构建和端到端测试质量门禁。

## 2. 优化后的数据链路

```text
冠层监测 PCB ─┐
               ├─> 无线网关 PCB ─> 串口通讯 PCB ─> Windows COM 口（9600）
根区监测 PCB ─┘                                      │
                                                      v
                                         后端串口采集与帧合并服务
                                                      │
                           数据校验、异常判定、幂等去重、历史入库
                                                      │
                  首页 / 数据大屏 / 历史记录 / 设备状态 / 数字孪生
```

串口服务支持断线自动重连、接收状态统计和短时间内的冠层/根区分帧合并。入库继续复用现有历史服务，因此 HTTP 推送和串口采集具有一致的数据校验、告警和去重语义。

## 3. 串口协议

串口使用 UTF-8 文本，每行一帧，行尾为 `\r\n` 或 `\n`。支持两种格式。

组合 JSON：

```json
{"eventId":"frame-001","canopy":{"temp":24.6,"hum":68.2,"co2":526,"o2":20.8,"lux":4300},"root":{"soilMoisture":57.1}}
```

SSCOM 键值帧：

```text
TEMP=24.6,HUM=68.2,CO2=526,O2=20.8,LIGHT=4300,SOIL=57.1,RAIN=0,WIND=1.7
```

温度、湿度、CO2 和光照为必填冠层指标。氧气、根区土壤湿度、降雨和风速为可选指标。系统不会使用上一条记录的必填指标补全缺失帧，避免把陈旧数据伪装成新数据；可选指标默认最多复用 60 秒。

## 4. 后端优化

- 新增 Windows `.NET SerialPort` 读取脚本，不引入额外串口 npm 依赖。
- 新增串口帧解析器，兼容 JSON、批量 JSON 和键值帧。
- 将冠层/根区合并逻辑抽成独立状态累加器并补充专项测试。
- 串口断开后按配置自动重连，采集状态可从 `/api/history/collector-status` 查询。
- 修复后端启动时重复执行初始化、建表和迁移的问题。
- 初始化流程改为可注入、可单元测试的独立服务。
- 可选指标增加最大新鲜度，避免设备离线后持续展示旧值。
- 继续使用数据库事务和幂等键，防止设备重试造成重复历史记录。

## 5. 前端优化

- 首页和数据大屏在真实模式下每 3 秒同步监测数据。
- 首页新增根区土壤湿度趋势视图。
- 大屏实时显示冠层温度、冠层湿度、冠层光照和根区土壤湿度。
- 实时指标名称明确区分冠层和根区，减少设备数据含义歧义。
- 首页和大屏共用实时轮询控制器，演示模式切换时自动启停服务端轮询。
- 汇总数据查询共享进行中的请求，避免定时刷新造成重复 API 调用和偶发空结果。
- 删除未使用的浏览器端密码加密工具和固定旧版 AES 密钥。

## 6. 配置说明

复制 `backend/.env.example` 为 `backend/.env`，至少配置数据库、管理员密码和串口参数：

```env
SENSOR_SERIAL_PORT=COM5
SENSOR_SERIAL_BAUD_RATE=9600
SENSOR_SERIAL_DATA_BITS=8
SENSOR_SERIAL_STOP_BITS=1
SENSOR_SERIAL_PARITY=none
SENSOR_SERIAL_RECONNECT_MS=5000
SENSOR_SERIAL_FRAME_SETTLE_MS=250
SENSOR_SERIAL_OPTIONAL_MAX_AGE_MS=60000
SENSOR_SERIAL_NODE_CODE=TEA-PCB-01
SENSOR_SERIAL_NODE_NAME=茶树冠层与根区监测节点
SENSOR_SERIAL_SOURCE_DEVICE=serial-gateway-pcb-01
```

同一个 COM 口通常只能由一个程序占用。正式采集时应关闭 SSCOM；需要查看原始帧时，先停止后端串口采集，再连接 SSCOM。

## 7. 质量保障

项目新增以下企业质量命令：

```bash
npm run test:structure
npm run test:smoke
npm run check
npm run check:all
```

- `test:structure`：检查本地导入、JSON、迁移序号、环境变量重复项、路由重复项和依赖锁一致性。
- `test:smoke`：执行结构审计、生产构建、后端健康与串口关键测试以及登录页 E2E。
- `check`：执行结构审计、Lint、类型检查、前端单元测试、生产构建和后端测试。
- `check:all`：在 `check` 基础上执行完整 Playwright 端到端测试。

本次企业测试结果和发布阻断项见 [TEST_REPORT.md](./TEST_REPORT.md)。

## 8. 部署与验收建议

生产环境要求 Node.js 22+、MySQL 8+ 和 Redis 6+。首次发布前执行：

```bash
npm ci
npm --prefix backend ci
npm run test:smoke
npm run check:all
```

硬件验收建议连续运行至少 24 小时，覆盖正常采样、分帧到达、串口断开重连、畸形数据、重复事件、突发批量和根区设备离线场景，并核对数据库、首页、大屏与历史记录的一致性。

## 9. 后续优化路线

- 将 `Home.vue` 和 `Device.vue` 按业务区域继续拆分为可复用组件。
- 将浏览器本地令牌迁移为 HttpOnly Secure Cookie，并增加 CSRF 防护。
- 增加 GitHub Actions，强制执行冒烟、全量测试和依赖安全审计。
- 建立 MySQL 迁移回滚演练、备份恢复演练和串口长期稳定性基准。
- 根据真实 PCB 固件协议补充 CRC、帧序号、设备时钟偏差和丢包率监控。

