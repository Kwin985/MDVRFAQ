// 指南文章数据源（构建期读取，生成 /guides/<slug>/ 与 /guides/en/<slug>/）
// draft:true 的条目只占位、不生成页面；正文用 Markdown。
module.exports = [
  {
    slug: 'mdvr-not-recording',
    date: '2026-12-08',
    zh: {
      title: 'MDVR 不录像、录像丢失怎么排查',
      desc: '从存储介质、录像计划、编码参数到供电四层定位 MDVR 不录像问题，附常见原因对照表与处理顺序。',
      tldr: [
        '先看硬盘 / SD 卡状态：未格式化、坏道、写满不覆盖是最常见原因。',
        '再查录像计划：定时录像时段、报警录像触发条件是否真的开启并生效。',
        '最后看编码与码流：分辨率或帧率超过设备能力，会出现单路掉帧甚至停止写入。',
      ],
      body: `## 一、先确认存储介质

MDVR 不录像，超过一半是存储介质的问题，而不是主机故障。

- **未格式化 / 文件系统异常**：新盘或异常断电后，设备可能无法识别分区。进入「存储管理」重新格式化。
- **坏道或寿命耗尽**：机械硬盘怕震动，车载环境建议用监控级硬盘或高耐久 SD 卡；健康状态异常时直接更换。
- **写满且未开启循环覆盖**：检查「循环录像」是否开启，否则写满后自动停止。

## 二、再查录像计划

存储正常但不写文件，通常是计划没生效：

1. 确认「定时录像」的时间段覆盖当前时间，且通道已勾选。
2. 报警录像（如移动侦测、IO 触发）需要单独开启，且触发后才会写入。
3. 部分机型有「默认录像」开关，关闭后只有计划内时段才录。

## 三、最后看编码与码流

- 单路分辨率 / 帧率设置过高，超过设备总编码能力，会出现某几路不录或掉帧。
- 双码流场景下，主码流用于录像、子码流用于预览，不要把录像绑定到子码流。
- 码流类型（H.264 / H.265）与平台或播放器不匹配时，文件存在但无法播放，容易被误判为「没录上」。

## 四、别忘了供电与重启

- 车辆点火瞬间电压跌落会导致设备重启，录像文件损坏或丢失。检查供电线径、加装延时断电模块。
- 观察设备是否反复重启：查看日志中的上电记录，频繁重启优先排查电源。

## 常见原因对照表

| 现象 | 优先排查 | 处理 |
| --- | --- | --- |
| 完全无录像文件 | 存储介质、录像计划 | 格式化存储、开启定时录像 |
| 有文件但无法播放 | 码流类型、播放器 | 改为 H.264 或换播放器 |
| 某几路不录 | 编码总能力、通道勾选 | 降低分辨率/帧率，检查通道 |
| 录像时间不连续 | 供电、重启 | 检查电压跌落与延时断电 |

## 下一步

- 用 [配置参数生成工具](/tools/config-gen/) 核对录像与编码相关参数。
- 浏览 [录像与编码主题](/zh/topics/recording/) 下的全部文档。
`,
      faq: [
        ['MDVR 硬盘满了会自动覆盖吗？', '需要开启「循环录像」。未开启时写满即停止，表现为突然不录像。'],
        ['换了新硬盘还是不能录像？', '先确认已在设备内格式化；部分机型要求硬盘容量与型号在兼容列表内。'],
        ['录像文件在电脑上打不开？', '多为 H.265 码流或专用封装，改用支持该格式的播放器，或把码流类型改为 H.264。'],
      ],
    },
    en: {
      title: 'MDVR Not Recording or Missing Footage: Troubleshooting Order',
      desc: 'A four-layer troubleshooting order for MDVR recording failures: storage, schedule, encoding and power, with a symptom-to-cause table.',
      tldr: [
        'Check the storage first: unformatted cards, bad sectors and full disks without overwrite cause most cases.',
        'Then verify the recording schedule: time ranges and alarm-triggered recording must both be enabled.',
        'Finally check encoding load: resolution or frame rate beyond device capacity stops some channels from writing.',
      ],
      body: `## 1. Storage first

More than half of "not recording" cases are storage problems, not a dead recorder.

- **Unformatted or corrupted file system**: after a new disk or an abnormal power loss, the partition may be unreadable. Re-format it in the storage menu.
- **Bad sectors or worn-out media**: spinning disks dislike vibration. Use surveillance-grade drives or high-endurance SD cards in vehicles.
- **Disk full without overwrite**: enable loop recording, otherwise writing stops when the disk is full.

## 2. Recording schedule

If storage is fine but no files appear, the schedule is usually not active:

1. Confirm the timed-recording window covers the current time and the channel is ticked.
2. Alarm recording (motion, IO trigger) must be enabled separately and only writes after a trigger.
3. Some models have a "default recording" switch; when off, only scheduled hours are recorded.

## 3. Encoding and bitrate

- Resolution or frame rate above the device's total encoding capacity causes dropped channels.
- In dual-stream setups, record the main stream and preview the sub-stream.
- If the codec (H.264 / H.265) does not match the player, files exist but cannot be played and look like "no recording".

## 4. Power and reboots

- Voltage dips at ignition can reboot the device and corrupt files. Check cable gauge and add a delayed power-off module.
- Look for repeated power-on entries in the log; frequent reboots point to the power path.

## Symptom-to-cause table

| Symptom | Check first | Action |
| --- | --- | --- |
| No files at all | Storage, schedule | Format media, enable timed recording |
| Files exist but won't play | Codec, player | Switch to H.264 or use a compatible player |
| Only some channels missing | Encoding capacity, channel selection | Lower resolution/frame rate, verify channels |
| Gaps in timeline | Power, reboots | Check voltage dips and delayed power-off |

## Next steps

- Verify recording and encoding parameters with the [config generator](/tools/config-gen/en/).
- Browse all documents under [Recording & Encoding](/en/topics/recording/).
`,
      faq: [
        ['Does an MDVR overwrite old footage automatically?', 'Only when loop recording is enabled. Otherwise writing stops once the disk is full.'],
        ['A new disk still does not record. Why?', 'Format it inside the device first; some models only accept disks from a compatibility list.'],
        ['Recorded files will not open on a PC. Why?', 'Usually H.265 or a proprietary container. Use a compatible player or switch the codec to H.264.'],
      ],
    },
  },
  {
    slug: 'mdvr-offline',
    date: '2026-12-08',
    draft: false,
    zh: {
      title: 'MDVR 无法上线、频繁掉线怎么排查',
      desc: '从 SIM 卡与信号、APN、平台地址端口到心跳与注册流程，逐层定位设备不上线问题。',
      tldr: [
        '先看 SIM 卡与信号：欠费、无信号、APN 错误占比最高。',
        '再核对平台地址与端口：域名解析失败或端口被拦同样表现为不上线。',
        '最后看注册与心跳：设备编号重复、协议不匹配会导致上线后立刻掉线。',
      ],
      body: `## 一、先看 SIM 卡与信号

设备不上线，第一层永远是「卡和信号」：

- **卡状态**：欠费、停机、未激活、流量池用尽。把卡插到手机能上网，不等于设备侧已激活——部分物联网卡绑定 IMEI。
- **天线**：4G 天线是否接、是否被金属车厢屏蔽。天线尽量贴在玻璃或塑料饰板内侧，远离主机与金属梁。
- **信号强度**：在设备信息页看 CSQ / RSRP。长期偏低时先解决覆盖，再谈平台配置。

## 二、再查 APN 与拨号

- **APN 不匹配**：公网卡与专网卡的 APN 不同，填错会一直拨号失败。
- **专网卡限制**：需要固定 IP、白名单或定向流量，未开通时表现为「有信号但连不上」。
- **拨号日志**：确认设备是否拿到 IP。拿不到 IP 属于链路问题，不要继续查平台。

## 三、平台地址、端口与协议

- **域名解析**：设备端 DNS 配置错误时，域名形式的地址无法解析，改用 IP 可快速验证。
- **端口被拦**：部分运营商或企业网络会拦非常用端口，换端口或用专网测试。
- **协议不匹配**：JT/T 808、厂商私有协议要一致，协议不对会「连上但注册失败」。

## 四、设备编号与心跳

- **编号重复**：两台设备用同一个 ID，平台会互相踢下线，表现为「上线几秒就掉」。
- **心跳过长**：心跳间隔超过平台判定阈值，平台会标记离线。
- **注册间隔**：重连过于频繁可能被平台限流，适当拉长重试间隔。

## 现象对照表

| 现象 | 优先排查 | 处理 |
| --- | --- | --- |
| 完全不上线，但有信号 | APN、平台地址 | 核对 APN，改用 IP 测试 |
| 上线几秒即掉 | 设备编号重复、协议 | 改唯一编号，核对协议 |
| 间歇掉线 | 信号弱、心跳 | 调整天线，缩短心跳 |
| 有 IP 但注册失败 | 端口、协议、白名单 | 换端口，加白名单 |

## 下一步

- 用 [配置参数生成工具](/tools/config-gen/) 核对网络与平台参数。
- 浏览 [平台与注册主题](/zh/topics/platform/) 下的全部文档。
`,
      faq: [
        ['设备有信号但一直不上线，最常见的原因是什么？', 'APN 填错，或平台地址/端口不可达。先把平台地址改成 IP 直连测试，可快速排除 DNS 问题。'],
        ['为什么设备上线几秒就掉线？', '多为设备编号与另一台设备重复，被平台互踢；也可能是协议不匹配，注册后被断开。'],
        ['物联网卡插手机能上网，设备却不行？', '部分物联网卡绑定 IMEI 或需要专网 APN，手机能用不代表设备侧已激活。'],
      ],
    },
    en: {
      title: 'MDVR Won\'t Come Online or Keeps Dropping',
      desc: 'Layer-by-layer diagnosis from SIM and signal to APN, server address, registration and heartbeat.',
      tldr: [
        'Check SIM and signal first: arrears, no coverage and wrong APN are the top causes.',
        'Verify server address and port: DNS failures or blocked ports look identical to an offline device.',
        'Check registration and heartbeat: duplicate device IDs or a protocol mismatch cause immediate drops.',
      ],
      body: `## 1. SIM and signal

The first layer is always the card and the signal:

- **Card status**: arrears, suspension, not activated, or an exhausted data pool. A card that browses in a phone is not necessarily activated for the device — some IoT SIMs are IMEI-locked.
- **Antenna**: connected, and not shielded by the metal body. Mount it against glass or plastic trim, away from the host and metal beams.
- **Signal strength**: check CSQ / RSRP on the device info page. If it stays low, fix coverage before touching server settings.

## 2. APN and dial-up

- **Wrong APN**: public and private APNs differ; a wrong value causes endless dial failures.
- **Private-network SIM**: may require a fixed IP, a whitelist or a dedicated data plan.
- **Dial log**: confirm the device obtained an IP. No IP means a link problem, not a server problem.

## 3. Server address, port and protocol

- **DNS**: if device DNS is misconfigured, a hostname will not resolve. Test with a raw IP.
- **Blocked port**: some carriers or corporate networks block uncommon ports.
- **Protocol mismatch**: JT/T 808 and vendor-private protocols must match, otherwise the device connects but fails to register.

## 4. Device ID and heartbeat

- **Duplicate ID**: two devices sharing one ID kick each other offline — the classic "online for a few seconds" symptom.
- **Heartbeat too long**: the server marks the device offline.
- **Reconnect interval**: very aggressive retries may be rate-limited by the platform.

## Symptom table

| Symptom | Check first | Action |
| --- | --- | --- |
| Never online but has signal | APN, server address | Verify APN, test with a raw IP |
| Drops seconds after connecting | Duplicate ID, protocol | Use a unique ID, verify protocol |
| Intermittent drops | Weak signal, heartbeat | Reposition antenna, shorten heartbeat |
| Has IP but fails to register | Port, protocol, whitelist | Change port, add whitelist |

## Next steps

- Verify network and server parameters with the [config generator](/tools/config-gen/en/).
- Browse [Platform & Registration](/en/topics/platform/) documents.
`,
      faq: [
        ['The device has signal but never comes online. Most common cause?', 'A wrong APN, or an unreachable server address/port. Test with a raw IP first to rule out DNS.'],
        ['Why does it connect and drop within seconds?', 'Usually a duplicate device ID being kicked by the platform, or a protocol mismatch.'],
        ['An IoT SIM works in a phone but not in the device. Why?', 'Some IoT SIMs are IMEI-locked or need a private APN; phone connectivity does not prove device-side activation.'],
      ],
    },
  },
  {
    slug: 'mdvr-selection',
    date: '2026-12-08',
    draft: false,
    zh: {
      title: '车载录像机怎么选：4 路还是 8 路，要不要上 AI',
      desc: '按车辆类型、摄像头数量、存储与网络条件、是否需 DSM/BSD 给出选型判断顺序。',
      tldr: [
        '先按摄像头数量定路数，再按是否需 AI 定算力，最后按存储与网络定型号。',
        '4 路适合出租车/网约车，8 路适合公交/客运/渣土车多角度覆盖。',
        'AI（DSM/BSD）不是必选项，先确认是否有监管或保险要求。',
      ],
      body: `## 第一步：定路数

路数由「要看几个角度」决定，不是越多越好：

- **4 路**：前后 + 车内 2 路，适合出租车、网约车、小型物流车。
- **8 路**：公交、客运、渣土车、冷链等需要多角度覆盖或挂车场景。
- **混合接入**：部分机型支持模拟 + IPC 混接，改造成本更低。

路数建议留 1 路余量给后续加装（车尾、货厢）。

## 第二步：定要不要 AI

AI 不是必选项，先确认「谁要求」：

- **DSM（驾驶员状态）**：疲劳、抽烟、打电话、离岗。
- **BSD（盲区）**：行人、非机动车、盲区车辆。
- **ADAS（前向）**：前车碰撞、车道偏离。

有监管平台要求、保险条款或事故取证需求时再上；否则先把录像和定位做稳。

## 第三步：定存储与网络

- **存储**：硬盘容量大、适合长时间录像，但怕震动；SD 卡成本低、抗震好，容量有限。
- **网络**：4G 全网通是底线，跨省运营选双卡；地下室/隧道场景关注断网补传。
- **定位**：GPS + 北斗双模更稳，冷链还要看温度传感器接入。

## 车型对照表

| 车型 | 建议路数 | AI | 备注 |
| --- | --- | --- | --- |
| 出租车 / 网约车 | 4 | 可选 DSM | 以车内为主 |
| 公交 / 客运 | 8 | DSM + BSD | 多门多角度 |
| 渣土车 | 8 | BSD + ADAS | 盲区与右转 |
| 冷链 | 4–8 | 可选 | 温度 + 定位 |

## 下一步

- 在 [产品选型](/products/zh/) 按主机/摄像头/配件筛选。
- 用 [配置参数生成工具](/tools/config-gen/) 核对通道与编码能力。
`,
      faq: [
        ['4 路和 8 路可以后期升级吗？', '硬件路数固定，无法通过软件扩容；选型时建议预留 1 路余量。'],
        ['AI 功能一定要选吗？', '取决于监管、保险或取证要求。没有硬性要求时，优先保证录像完整与定位稳定。'],
        ['硬盘和 SD 卡怎么选？', '长时间录像选硬盘，震动大或容量需求小选 SD 卡；两者都应使用监控级介质。'],
      ],
    },
    en: {
      title: 'How to Choose a Mobile DVR: 4-Channel vs 8-Channel and AI',
      desc: 'A decision order based on vehicle type, camera count, storage, connectivity and DSM/BSD requirements.',
      tldr: [
        'Pick channel count first, then AI compute, then storage and connectivity.',
        '4 channels suit taxis and ride-hailing; 8 channels suit buses and multi-angle trucks.',
        'AI (DSM/BSD) is optional unless regulation or insurance requires it.',
      ],
      body: `## Step 1: Channel count

Channel count follows how many angles you must cover, not "more is better":

- **4 channels**: front, rear and two in-cabin views. Suits taxis, ride-hailing and small delivery vans.
- **8 channels**: buses, coaches, tipper trucks and cold-chain vehicles that need multi-angle coverage or a trailer.
- **Hybrid input**: some models accept analog + IP cameras, which lowers retrofit cost.

Leave one spare channel for later additions (rear cargo, trailer).

## Step 2: AI or not

AI is optional. First ask who requires it:

- **DSM**: fatigue, smoking, phone use, driver absence.
- **BSD**: pedestrians, cyclists and vehicles in the blind spot.
- **ADAS**: forward collision, lane departure.

Add AI when regulation, insurance or incident evidence demands it; otherwise stabilise recording and positioning first.

## Step 3: Storage and connectivity

- **Storage**: hard drives offer capacity for long recording but dislike vibration; SD cards are shock-resistant with limited capacity.
- **Network**: 4G multi-band is the baseline; dual SIM for cross-province fleets; check offline re-upload for garages and tunnels.
- **Positioning**: GPS + BeiDou dual mode; cold-chain also needs temperature sensor input.

## Vehicle table

| Vehicle | Channels | AI | Note |
| --- | --- | --- | --- |
| Taxi / ride-hailing | 4 | Optional DSM | In-cabin focus |
| Bus / coach | 8 | DSM + BSD | Multiple doors |
| Tipper truck | 8 | BSD + ADAS | Blind spot, right turn |
| Cold chain | 4–8 | Optional | Temperature + GPS |

## Next steps

- Filter hosts, cameras and accessories in [Products](/products/en/).
- Check channel and encoding capacity with the [config generator](/tools/config-gen/en/).
`,
      faq: [
        ['Can 4 channels be upgraded to 8 later?', 'Channel count is fixed by hardware; leave one spare channel at selection time.'],
        ['Is AI mandatory?', 'It depends on regulation, insurance or evidence requirements. Without a hard requirement, prioritise recording integrity and stable positioning.'],
        ['Hard drive or SD card?', 'Hard drives for long recording, SD cards where vibration is high or capacity needs are small; use surveillance-grade media either way.'],
      ],
    },
  },
  {
    slug: 'mdvr-config-workflow',
    date: '2026-12-08',
    draft: false,
    zh: {
      title: 'MDVR 配置到上线：从参数生成到平台验证的完整流程',
      desc: '用配置参数生成工具产出 XML，扫码下发，再在平台侧验证在线、定位与录像。',
      tldr: [
        '先在配置生成工具里按模块改参数并导出 XML。',
        '手机扫码配置适合现场批量下发，电脑端适合精调。',
        '上线后必须验证三件事：在线状态、GPS 定位、录像回放。',
      ],
      body: `## 一、准备参数

动手前先拿到四类信息：

1. 设备型号与固件版本（参数项随版本变化）。
2. 平台地址、端口、协议（JT/T 808 或厂商私有协议）。
3. 设备编号规则（通常与车牌或 SIM 卡绑定）。
4. 录像与报警策略（定时/报警、通道、码流）。

## 二、生成配置

打开 [配置参数生成工具](/tools/config-gen/)，按模块逐项修改：

- **基本配置**：车牌、设备编号、时区。
- **网络与平台**：APN、平台 IP/端口、注册间隔。
- **录像与编码**：通道开关、分辨率、码流类型。
- **报警与 AI**：报警输入、DSM/BSD 开关与灵敏度。

改完在右侧预览确认 XML 结构，再导出文件。

## 三、下发到设备

- **电脑**：U 盘导入，或网页端上传 XML。
- **手机**：[扫码快速配置](/tools/qrconfig-zh.html) 生成二维码，设备摄像头扫码下发，适合现场批量。
- **批量**：同型号设备复用同一份模板，只改编号与车牌。

## 四、平台侧验证

上线后逐项确认，不要只看「在线」：

| 检查项 | 方法 | 异常处理 |
| --- | --- | --- |
| 在线状态 | 平台设备列表 | 查 APN / 平台地址 |
| GPS 定位 | 地图位置与轨迹 | 查天线与坐标系 |
| 录像回放 | 抽最近 10 分钟 | 查存储与录像计划 |
| 报警上报 | 触发一次 IO / 移动侦测 | 查报警使能与联动 |

## 下一步

- 配置项含义见 [模块与 XML 标签参考](/tools/config-gen/en/reference/)。
- 排障思路见 [不录像排查指南](/guides/mdvr-not-recording/)。
`,
      faq: [
        ['配置文件导入后不生效？', '先确认固件版本与参数项匹配，再检查是否需要重启；部分参数断电重启后才生效。'],
        ['扫码配置和电脑配置有什么区别？', '参数项一致。扫码适合现场批量下发，电脑端适合精调与导出备份。'],
        ['同型号设备可以共用一份配置吗？', '可以，但设备编号、车牌、SIM 相关参数必须逐台修改，否则平台会互踢。'],
      ],
    },
    en: {
      title: 'MDVR Configuration to Go-Live: From Parameter Generation to Platform Verification',
      desc: 'Generate XML with the config tool, push it by QR code, then verify online status, GPS and playback.',
      tldr: [
        'Edit parameters by module in the generator and export XML.',
        'QR push suits on-site batch deployment; the desktop UI suits fine-tuning.',
        'After go-live, verify three things: online status, GPS fix and recording playback.',
      ],
      body: `## 1. Gather inputs

Four things before you touch the tool:

1. Device model and firmware version (parameter sets change between versions).
2. Server address, port and protocol (JT/T 808 or vendor private).
3. Device ID rule (usually tied to the plate or SIM).
4. Recording and alarm policy (scheduled/alarm, channels, stream type).

## 2. Generate the configuration

Open the [config generator](/tools/config-gen/en/) and edit module by module:

- **Basic**: plate, device ID, time zone.
- **Network & server**: APN, server IP/port, registration interval.
- **Recording & encoding**: channel enable, resolution, codec.
- **Alarm & AI**: alarm inputs, DSM/BSD switches and sensitivity.

Check the XML preview on the right before exporting.

## 3. Push to the device

- **Desktop**: import from USB, or upload the XML in the web UI.
- **Phone**: [QR quick config](/tools/qrconfig-en.html) renders a QR code the device camera can scan — good for on-site batches.
- **Batch**: reuse one template for identical models, changing only ID and plate.

## 4. Verify on the platform

Do not stop at "online":

| Check | Method | If it fails |
| --- | --- | --- |
| Online status | Device list | Check APN / server address |
| GPS | Map position and track | Check antenna and coordinate system |
| Playback | Last 10 minutes | Check storage and schedule |
| Alarms | Trigger one IO / motion event | Check alarm enable and linkage |

## Next steps

- Parameter meanings: [module and XML tag reference](/tools/config-gen/en/reference/).
- Troubleshooting: [MDVR not recording](/guides/en/mdvr-not-recording/).
`,
      faq: [
        ['The imported configuration does not take effect. Why?', 'Check that the firmware version matches the parameter set, then reboot; some parameters only apply after a power cycle.'],
        ['QR config vs desktop config?', 'Same parameters. QR suits on-site batch pushes; desktop suits fine-tuning and backup.'],
        ['Can identical models share one configuration?', 'Yes, but device ID, plate and SIM-related fields must be changed per unit, otherwise the platform kicks duplicates.'],
      ],
    },
  },
  {
    slug: 'mdvr-gps-drift',
    date: '2026-12-08',
    draft: false,
    zh: {
      title: 'MDVR GPS 漂移、定位不准怎么处理',
      desc: '区分天线安装、搜星环境、坐标系与平台偏移四类原因，给出验证方法。',
      tldr: [
        '先看搜星数与信噪比，天线位置和遮挡影响最大。',
        '再看坐标系：设备与平台使用不同坐标系会产生固定偏移。',
        '最后看平台偏移设置：部分平台允许手动校正。',
      ],
      body: `## 一、先看天线与搜星

- 天线朝向天空，放在仪表台或挡风玻璃内侧，远离金属梁与主机。
- 检查延长线接头是否松动，劣质延长线会明显衰减信号。
- 冷启动需要时间搜星，刚上电几分钟内漂移属正常。

在设备信息页看卫星数与信噪比。卫星数长期偏低时，优先调整安装位置。

## 二、区分「漂移」还是「固定偏移」

- **随机小幅跳动**：静止时几米内跳动，通常是正常定位误差。
- **固定方向偏移**：轨迹整体平移数百米，多为坐标系不一致。
- **隧道 / 地库丢失**：环境遮挡，靠惯性导航或补传解决。

## 三、坐标系与平台

- 设备通常输出 WGS-84，国内地图多用 GCJ-02；直接叠加会出现固定偏移。
- 平台若提供坐标校正或偏移设置，按平台文档配置。
- 换底图后偏移随之变化，基本可判定为坐标系问题。

## 四、环境因素

城市峡谷、高架下、地下车库会明显影响定位。这类场景看轨迹连续性，而不是单点精度。

## 现象对照表

| 现象 | 判断 | 处理 |
| --- | --- | --- |
| 静止小幅跳动 | 正常误差 | 无需处理 |
| 整体固定偏移 | 坐标系不一致 | 统一坐标系或平台校正 |
| 隧道内丢失 | 环境遮挡 | 惯性导航 / 补传 |
| 长期搜星少 | 天线位置 | 调整安装位置 |

## 下一步

- 核对定位与上报参数：[配置参数生成工具](/tools/config-gen/)。
- 浏览 [平台与注册主题](/zh/topics/platform/)。
`,
      faq: [
        ['GPS 漂移多少算正常？', '静止时数米内的随机跳动属于正常误差；整体平移数百米通常是坐标系问题。'],
        ['为什么换了地图后位置偏了？', '不同底图使用的坐标系不同，先确认设备输出与平台显示是否统一。'],
        ['隧道里没有轨迹怎么办？', '属于遮挡导致的信号丢失，可依赖惯性导航或设备端的轨迹补传。'],
      ],
    },
    en: {
      title: 'MDVR GPS Drift and Inaccurate Positioning',
      desc: 'Separate antenna placement, sky view, coordinate system and platform offset, with verification steps.',
      tldr: [
        'Check satellite count and SNR first; antenna placement and obstruction matter most.',
        'Then check the coordinate system: device and platform using different systems cause a fixed offset.',
        'Finally check platform offset settings; some platforms allow manual correction.',
      ],
      body: `## 1. Antenna and satellites

- Face the antenna to the sky on the dashboard or behind the windshield, away from metal beams and the host.
- Check extension cable connectors; a poor cable attenuates the signal noticeably.
- A cold start needs time to acquire satellites; drift in the first few minutes after power-up is normal.

Check satellite count and SNR on the device info page. If the count stays low, reposition the antenna first.

## 2. Drift vs fixed offset

- **Random small jitter**: a few metres while stationary is normal positioning error.
- **Fixed-direction offset**: the whole track shifts by hundreds of metres, usually a coordinate-system mismatch.
- **Loss in tunnels or basements**: obstruction; solved by dead reckoning or re-upload.

## 3. Coordinate system and platform

- Devices usually output WGS-84 while Chinese maps use GCJ-02; overlaying them directly produces a fixed offset.
- If the platform offers coordinate correction or offset settings, follow its documentation.
- If the offset changes after switching the base map, it is almost certainly the coordinate system.

## 4. Environment

Urban canyons, underpasses and underground garages degrade positioning. Judge track continuity rather than single-point accuracy in these scenarios.

## Symptom table

| Symptom | Diagnosis | Action |
| --- | --- | --- |
| Small jitter when stationary | Normal error | No action |
| Fixed whole-track offset | Coordinate mismatch | Unify the system or correct on the platform |
| Loss in tunnels | Obstruction | Dead reckoning / re-upload |
| Persistently few satellites | Antenna placement | Reposition the antenna |

## Next steps

- Verify positioning and reporting parameters with the [config generator](/tools/config-gen/en/).
- Browse [Platform & Registration](/en/topics/platform/).
`,
      faq: [
        ['How much GPS drift is normal?', 'A few metres of random jitter while stationary is normal; a whole-track shift of hundreds of metres usually means a coordinate-system mismatch.'],
        ['Why does the position shift after changing the map?', 'Different base maps use different coordinate systems; confirm the device output and platform display match.'],
        ['No track inside tunnels?', 'That is signal loss from obstruction; rely on dead reckoning or device-side track re-upload.'],
      ],
    },
  },
];
