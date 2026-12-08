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
    draft: true,
    zh: {
      title: 'MDVR 无法上线、频繁掉线怎么排查',
      desc: '从 SIM 卡与信号、APN、平台地址端口到心跳与注册流程，逐层定位设备不上线问题。',
      tldr: [
        '先看 SIM 卡与信号：欠费、无信号、APN 错误占比最高。',
        '再核对平台地址与端口：域名解析失败或端口被拦同样表现为不上线。',
        '最后看注册与心跳：设备编号重复、协议不匹配会导致上线后立刻掉线。',
      ],
      body: `## 排查顺序\n\n1. SIM 卡状态与信号强度\n2. APN 与拨号结果\n3. 平台地址、端口、协议\n4. 设备编号与心跳\n`,
      faq: [],
    },
    en: {
      title: 'MDVR Won\'t Come Online or Keeps Dropping',
      desc: 'Layer-by-layer diagnosis from SIM and signal to APN, server address, registration and heartbeat.',
      tldr: [
        'Check SIM and signal first: arrears, no coverage and wrong APN are the top causes.',
        'Verify server address and port: DNS failures or blocked ports look identical to an offline device.',
        'Check registration and heartbeat: duplicate device IDs or a protocol mismatch cause immediate drops.',
      ],
      body: `## Troubleshooting order\n\n1. SIM status and signal strength\n2. APN and dial-up result\n3. Server address, port and protocol\n4. Device ID and heartbeat\n`,
      faq: [],
    },
  },
  {
    slug: 'mdvr-selection',
    draft: true,
    zh: {
      title: '车载录像机怎么选：4 路还是 8 路，要不要上 AI',
      desc: '按车辆类型、摄像头数量、存储与网络条件、是否需 DSM/BSD 给出选型判断顺序。',
      tldr: [
        '先按摄像头数量定路数，再按是否需 AI 定算力，最后按存储与网络定型号。',
        '4 路适合出租车/网约车，8 路适合公交/客运/渣土车多角度覆盖。',
        'AI（DSM/BSD）不是必选项，先确认是否有监管或保险要求。',
      ],
      body: `## 选型三步\n\n1. 路数\n2. AI 算力\n3. 存储与网络\n`,
      faq: [],
    },
    en: {
      title: 'How to Choose a Mobile DVR: 4-Channel vs 8-Channel and AI',
      desc: 'A decision order based on vehicle type, camera count, storage, connectivity and DSM/BSD requirements.',
      tldr: [
        'Pick channel count first, then AI compute, then storage and connectivity.',
        '4 channels suit taxis and ride-hailing; 8 channels suit buses and multi-angle trucks.',
        'AI (DSM/BSD) is optional unless regulation or insurance requires it.',
      ],
      body: `## Three-step selection\n\n1. Channel count\n2. AI compute\n3. Storage and network\n`,
      faq: [],
    },
  },
  {
    slug: 'mdvr-config-workflow',
    draft: true,
    zh: {
      title: 'MDVR 配置到上线：从参数生成到平台验证的完整流程',
      desc: '用配置参数生成工具产出 XML，扫码下发，再在平台侧验证在线、定位与录像。',
      tldr: [
        '先在配置生成工具里按模块改参数并导出 XML。',
        '手机扫码配置适合现场批量下发，电脑端适合精调。',
        '上线后必须验证三件事：在线状态、GPS 定位、录像回放。',
      ],
      body: `## 流程\n\n1. 生成配置\n2. 下发\n3. 平台验证\n`,
      faq: [],
    },
    en: {
      title: 'MDVR Configuration to Go-Live: From Parameter Generation to Platform Verification',
      desc: 'Generate XML with the config tool, push it by QR code, then verify online status, GPS and playback.',
      tldr: [
        'Edit parameters by module in the generator and export XML.',
        'QR push suits on-site batch deployment; the desktop UI suits fine-tuning.',
        'After go-live, verify three things: online status, GPS fix and recording playback.',
      ],
      body: `## Workflow\n\n1. Generate configuration\n2. Push\n3. Verify on platform\n`,
      faq: [],
    },
  },
  {
    slug: 'mdvr-gps-drift',
    draft: true,
    zh: {
      title: 'MDVR GPS 漂移、定位不准怎么处理',
      desc: '区分天线安装、搜星环境、坐标系与平台偏移四类原因，给出验证方法。',
      tldr: [
        '先看搜星数与信噪比，天线位置和遮挡影响最大。',
        '再看坐标系：设备与平台使用不同坐标系会产生固定偏移。',
        '最后看平台偏移设置：部分平台允许手动校正。',
      ],
      body: `## 排查顺序\n\n1. 天线与搜星\n2. 坐标系\n3. 平台偏移\n`,
      faq: [],
    },
    en: {
      title: 'MDVR GPS Drift and Inaccurate Positioning',
      desc: 'Separate antenna placement, sky view, coordinate system and platform offset, with verification steps.',
      tldr: [
        'Check satellite count and SNR first; antenna placement and obstruction matter most.',
        'Then check the coordinate system: device and platform using different systems cause a fixed offset.',
        'Finally check platform offset settings; some platforms allow manual correction.',
      ],
      body: `## Order\n\n1. Antenna and satellites\n2. Coordinate system\n3. Platform offset\n`,
      faq: [],
    },
  },
];
