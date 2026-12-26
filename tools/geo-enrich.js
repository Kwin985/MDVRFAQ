// GEO 增强：为上游新增/重点页提供「结论先行」摘要与 FAQPage 问答。
// 全部依据上游正文提炼，构建期注入，不改动 data/ 中的上游原文。
// 已有自动 FAQPage 的页（zh 708 / zh 711）只补 tldr，避免重复。
module.exports = {
  '703': {
    zh: {
      tldr: [
        '全量迁移：拷贝 gserver_dbdata 到新服务器的对应路径，与实时数据库迁移到另一磁盘的操作一致。',
        '基础数据：先在旧服务器手动备份，再在服务器软件中导入车辆、设备、公司、用户与角色信息。',
        '大数据（GPS 轨迹、报警等）随 gserver_dbdata 一起迁移，不包含在基础数据导出里。',
      ],
      faq: [
        ['基础数据包括哪些内容？', '车辆信息、设备信息、公司信息、用户信息、角色信息等；不包含 GPS 轨迹与报警记录。'],
        ['迁移全部数据和迁移基础数据有什么区别？', '全部数据直接拷贝 gserver_dbdata 目录，包含轨迹与报警；基础数据需先在旧服务器手动备份，再在服务器软件中导入。'],
      ],
    },
  },
  '704': {
    en: {
      tldr: [
        'Full migration: copy the gserver_dbdata folder to the matching path on the new server.',
        'Basic-data migration: back up manually on the old server, then import vehicles, devices, companies, users and roles.',
        'Big data (GPS tracks, alarms) is carried inside gserver_dbdata, not in the basic-data export.',
      ],
      faq: [
        ['What is included in basic data?', 'Vehicle, device, company, user and role records; GPS tracks and alarms are excluded.'],
        ['How do I migrate all data?', 'Copy the gserver_dbdata folder to the corresponding path on the target server, the same workflow as moving the live database to another disk.'],
      ],
    },
  },
  '708': {
    zh: {
      tldr: [
        '平台邮件能力分三块：发件邮箱配置、定时报表订阅、报警联动发邮件。',
        '配置路径：服务器管理 → 参数配置 → 微信/邮件/电话，填写 SMTP 地址、端口、发件邮箱与授权码。',
        '支持 163、QQ、Gmail、Outlook（OAuth2）等邮箱；启用订阅前先做一次测试发送。',
      ],
    },
  },
  '709': {
    en: {
      tldr: [
        'Three parts: sending mailbox setup, scheduled report subscription, and alarm-linkage emails.',
        'Configure the sender under Server Management → Parameter Configuration → WeChat/Email/Phone with SMTP host, port and authorization code.',
        'Supports 163, QQ, Gmail and Outlook (OAuth2); run a test send before enabling subscriptions.',
      ],
      faq: [
        ['Where do I configure the sending mailbox?', 'Under Server Management → Parameter Configuration → WeChat/Email/Phone; enter the SMTP address, port, sender email and authorization code.'],
        ['Can the platform push reports on a schedule?', 'Yes. Mail subscription pushes daily, weekly, monthly and yearly reports to specified recipients.'],
      ],
    },
  },
  '710': {
    en: {
      tldr: [
        'Use this when a device reports an active safety alarm but the platform does not display it.',
        'Add the alarm type manually in the server background, replacing an existing slot within the same category column (e.g. BSD front-left blind spot under the BSD column).',
        'Check whether the array value already exists before filling it in: edit the value on the right of "=" if present, otherwise add it.',
      ],
      faq: [
        ['Why does the platform not show an active safety alarm sent by the device?', 'The alarm type may not be defined on the server; add or replace it manually in the matching BSD/ADAS column.'],
        ['Can I add a BSD alarm inside the ADAS column?', 'No. Replace an existing entry within the same alarm category column, such as "Blind Spot Detection BSD" for BSD alarms.'],
      ],
    },
  },
  '711': {
    zh: {
      tldr: [
        '本文对应第 4 档「（深度睡眠）MCU离线」：待机期间仅 MCU 工作，CPU、4G、GPS 关闭，唤醒后约 12 秒启动 Linux。',
        '通过下发配置开启；ucMcuPowerMode="2" 与 usWakeupInterval="30" 为每 30 分钟间隔唤醒的示例。',
        '三种唤醒模式：报警触发、间隔周期、报警触发+间隔周期；完成录像或定位/电压上报后回到待机。',
      ],
    },
  },
  '712': {
    en: {
      tldr: [
        'Applies to mode 4, "Deep Sleep (MCU Offline)": only the MCU stays powered, 4G and GPS are off, and Linux boots in about 12 seconds after wake-up.',
        'Enable by pushing configuration; ucMcuPowerMode="2" with usWakeupInterval="30" is a 30-minute periodic wake-up example.',
        'Three modes: alarm-triggered, periodic, and alarm-triggered + periodic; the device returns to standby after reporting.',
      ],
      faq: [
        ['Is the device online during standby?', 'No. In Deep Sleep (MCU Offline) the 4G and GPS are off. They recover after wake-up so the device can report position, voltage or alarms.'],
        ['How long does wake-up take?', 'Linux starts in approximately 12 seconds, then the device performs the configured task and returns to standby.'],
      ],
    },
  },
  '702': {
    en: {
      tldr: [
        'Move the real-time database to another disk by changing my.ini, not by reinstalling the server.',
        'Order: check the path in my.ini → stop the server software → copy gserver_dbdata to the new disk (path must not contain Chinese characters) → update my.ini → restart.',
      ],
      faq: [
        ['Why must the target path avoid Chinese characters?', 'The server software reads the my.ini path directly; non-ASCII characters can break database loading after the restart.'],
        ['Do I need to stop the server before copying?', 'Yes. Stop the server software first so the database files are not being written while you copy them.'],
      ],
    },
  },
  '674': {
    zh: {
      tldr: [
        '扫码导入不需要设备联网、不用拔插 SD 卡，摄像头扫一张二维码数秒即可完成配置。',
        '前提：固件为 M93Hv-APP-TQRC004.crc 及之后版本；插好 4G 卡与天线（仅用于导入后验证平台上线）。',
        '把 qrcfg.txt（内容 qrcfg_chn=1）放到设备磁盘第一分区根目录，可让设备一直保持扫码检测；不放则仅在开机后约 5 分钟内接受扫码。',
      ],
      faq: [
        ['设备扫不进二维码怎么办？', '先确认固件版本支持扫码导入；若开机已超过约 5 分钟，把 qrcfg.txt（内容 qrcfg_chn=1）放到设备磁盘第一分区根目录，让设备持续保持扫码检测，并避免强反光。'],
        ['扫码导入需要设备先联网吗？', '不需要。扫码本身离线完成；联网只用于导入后验证平台是否上线。'],
      ],
    },
  },
  '675': {
    en: {
      tldr: [
        'QR import needs no device network and no SD card swapping; the camera scans a code and applies settings in seconds.',
        'Prerequisites: firmware M93Hv-APP-TQRC004.crc or later, with a 4G SIM and antenna fitted (only needed to verify go-live afterwards).',
        'Put qrcfg.txt containing qrcfg_chn=1 in the root of the first partition to keep scan detection active; otherwise the device accepts scans for about 5 minutes after boot.',
      ],
      faq: [
        ["Why won't the device accept a QR code?", 'Check the firmware version first. Without qrcfg.txt the device only accepts scans for about 5 minutes after boot; place qrcfg.txt (qrcfg_chn=1) in the root of the first partition and avoid glare.'],
        ['Does QR import require the device to be online?', 'No. Import is offline; connectivity is only needed afterwards to verify platform registration.'],
      ],
    },
  },
};
