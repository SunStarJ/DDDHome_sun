# Fold3 中控屏背光控制开发计划

**进度：待现场测试。下一步先做 T1，记录背光表现，再决定是否连接无线 ADB。**

目标是从 Home Assistant（HA）关闭 14 英寸外接屏的真实背光，让中控主机保留网络唤醒能力。唤醒后应能回到 DDDHome 大屏。系统解锁、显示纯黑网页和切断主机电源均不在本次范围内。

## 1. 交接状态

- [x] 已知条件：无 Root 的 Galaxy Z Fold3，Android 14，已改为无电池常供电，使用 HA Android 客户端，非 DeX 模式。
- [x] 屏幕有 HDMI 连线，盒子另有 Type-C 接口。线缆方向、驱动板型号、供电是否独立仍需核实。
- [x] 已确认 HA 有移动应用通知通道和设备锁定传感器。交互状态、亮度和自动熄屏超时传感器此前未启用。
- [x] 原开发机已安装 ADB。换电脑时先运行 `adb version`，缺失时安装 [Android Platform Tools](https://developer.android.com/tools/releases/platform-tools)。
- [ ] T1 电源键与背光测试
- [ ] T2 无线 ADB 配对和显示链路识别
- [ ] T3 短时、长时休眠与网络唤醒
- [ ] T4 选择控制方案，完成 HA 接入与验收

现有 DDDHome Sun 1.0.36 已支持卡片管理。本计划只记录后续开发工作，尚未部署屏幕控制服务、MQTT 指令或自动化。

## 2. 回家先做 T1 · 约 5 分钟

1. 准备另一台可以使用 HA 的设备。先确认盒子电源键能操作，并有现场恢复画面的方法。不要拔掉无电池主机的供电。
2. 查看屏幕背面型号、电源输入、HDMI 和 Type-C 线分别接到哪里。记录屏幕是否有独立电源键、菜单中的无信号待机选项。
3. 在较暗环境下短按一次主机电源键。观察画面、面板边缘漏光、指示灯变化和进入待机的耗时，至少等待 60 秒。若仍显示无信号提示，再等到菜单设定的待机时限。
4. 再短按一次恢复，记录是否回到面板、是否出现锁屏、是否需要手动操作。无法恢复时暂停后续休眠测试。

| 结果 | 观察 | 下一步 |
|---|---|---|
| A | 背光随主机休眠熄灭 | 进入 T2 和 T3 |
| B | 先提示无信号，随后背光熄灭 | 记录延迟，进入 T2 和 T3，重点测 HDMI 自动恢复 |
| C | 画面全黑但屏幕仍发光 | 先查显示器节能、无信号待机设置，再复测 |
| D | 外屏继续显示画面 | 检查独立显示输出和显示器自身控制方式 |

若面板类型或背光状态无法判定，记录为“未知”。可用独立的屏幕功率读数辅助确认。主机锁定、Android 交互状态、HDMI 断信号都不能单独证明背光已关。

## 3. T2 · 在家通过无线 ADB 只读检查

电脑与盒子接入同一可信 Wi-Fi。在开发者选项中启用无线调试，打开“使用配对码配对设备”。配对端口和无线调试主页上的连接端口通常不同。以下命令在 PowerShell 中运行，配对码仅在 ADB 交互提示里输入。

```powershell
adb version
$pair = Read-Host '配对窗口显示的 IP:配对端口'
adb pair $pair
$target = Read-Host '无线调试主页显示的 IP:连接端口'
adb connect $target
adb devices -l
```

确认目标设备状态为 `device`，每次重连检查端口。如设备列表使用其他序列名，把下面的变量设置成目标行第一列，避免误操作其他设备。

```powershell
$device = Read-Host '目标设备序列名'
adb -s $device shell getprop ro.product.model
adb -s $device shell dumpsys display | Select-String 'DisplayDeviceInfo|EXTERNAL|INTERNAL|mDisplayState'
adb -s $device shell dumpsys power | Select-String 'mWakefulness|Display Power|mIsPowered|mStayOn'
adb -s $device shell settings get system screen_off_timeout
adb -s $device shell settings get global stay_on_while_plugged_in
```

核对目标型号、外屏数量、供电时保持唤醒设置及 HA 客户端常亮选项。厂商系统字段可能不同。输出仅在本地看，不直接粘贴到公开仓库。

## 4. T3 · 分开验证休眠与唤醒

现场有人且已确认物理按键可以恢复时再执行。先测一轮，再测 10 分钟和隔夜待机。每轮只发一次休眠和一次唤醒，避免使用会翻转状态的电源键命令。

```powershell
# 第一步：请求系统休眠，执行后停下来记录实际背光变化
adb -s $device shell input keyevent KEYCODE_SLEEP
```

等待本轮规定时间。检查另一台设备上 HA 是否仍能收到主机状态，区分传感器最后上报时间和实时在线状态。随后单独执行下面的唤醒命令。

```powershell
# 第二步：请求唤醒
adb -s $device shell input keyevent KEYCODE_WAKEUP
```

若 ADB 已断线，记录失败并用物理按键恢复。无线 ADB 掉线不能证明其他网络唤醒方式也失效。经用户单独同意后，可在另一轮中用 HA Companion 的 `command_screen_on` 测试通知唤醒。此命令不会解除安全锁屏。无需在脚本里保存 PIN。

测试后运行 `adb disconnect $target`，并在盒子上关闭无线调试，必要时撤销配对。不要将 ADB 端口映射到公网。

## 5. T4 · 根据结果选择控制方案

| 条件 | 实现方向 | 进入下一阶段前的验证 |
|---|---|---|
| A/B 且网络唤醒可靠 | 优先验证 HA 通知唤醒和 Android 本机休眠能力。若需立即休眠，再评估授权的设备管理服务或 Fully Kiosk | 确认是否触发安全锁屏、后台保活及冷启动恢复 |
| 关闭背光后主机也失去网络响应 | 优先研究显示器独立待机，保持主机运行 | 复测至少 30 分钟的网络可达性 |
| C/D 且驱动板支持外部控制 | 查型号手册和完整链路对 HDMI-CEC 或其他控制接口的支持 | 实测能分别请求待机与开机，再确认状态反馈 |
| 屏幕独立供电且来电自启 | 可评估仅控制屏幕电源的智能插座 | 确认不会给主机断电，确认来电能恢复画面 |
| 共用电源或供电不明 | 暂停电源改造，补充驱动板型号和接口信息 | 未确认前不接继电器、不短接按键、不切断共用供电 |

ADB 仅用于现场诊断。若最终选择自研服务，可评估局域网 MQTT，使用独立受限账号、命令与状态分离、非保留命令和在线状态。不得因重连重放休眠命令。未明确授权前不创建自动化、不改设备权限。

### HA 和 DDDHome 交付标准

- 有可靠背光反馈才显示开关状态。只能发命令时提供“请求熄屏”和“请求唤醒”两个按钮，状态显示“未确认”。保留其他终端上的唤醒入口。
- HA 的设备锁定、交互状态与显示器背光分开标注。不可达时显示离线，避免误显示“已关闭”。
- 先用独立测试面板验证，再接入卡片管理。保持原有户型和默认模板，暂不加入定时或离家自动化。
- 连续 5 次开关均成功，记录最长唤醒时间。至少完成一次 30 分钟和一次隔夜待机复测；恢复后无需重新插线，确认 HA 数据继续刷新。
- 回退时停用新增控制入口、撤销临时权限，恢复原先常亮与待机设置。保留物理恢复方法。

## 6. 现场记录与跨设备续接

| 测试 | 时长 | 背光结果 / 熄灭耗时 | 网络是否可达 | 唤醒耗时 / 是否回到面板 |
|---|---|---|---|---|
| T1 物理键 | 60 秒以上 | 待填 | 待填 | 待填 |
| T3 ADB | 1 分钟 | 待填 | 待填 | 待填 |
| T3 ADB | 10 分钟 | 待填 | 待填 | 待填 |
| 实际控制通道 | 30 分钟 | 待填 | 待填 | 待填 |
| 实际控制通道 | 隔夜 | 待填 | 待填 | 待填 |

在另一台电脑上打开本文件或拉取仓库最新 main 分支。后续只把脱敏的测试结论、选定方案与下一步提交到本文件。不要提交 IP、端口、配对码、序列号、令牌、原始诊断输出或家庭照片。

可复制给下一次会话：

> 请读取 docs/fold3-display-control.md，继续 Fold3 中控屏背光控制。T1 结果为 __，屏幕型号 __，供电是否独立 __，按键唤醒后 __。先做尚未完成的只读检查，确认有人在现场后再测试休眠。不要切断主机供电或修改现有自动化。完成后把脱敏进度同步回这份文档。

## 参考资料

- [Android 官方无线 ADB 配对指南](https://developer.android.com/tools/adb#wireless)
- [Android KEYCODE_SLEEP](https://developer.android.com/reference/android/view/KeyEvent#KEYCODE_SLEEP) 与 [KEYCODE_WAKEUP](https://developer.android.com/reference/android/view/KeyEvent#KEYCODE_WAKEUP)
- [HA Companion 通知命令](https://companion.home-assistant.io/docs/notifications/notification-commands/#screen-on)
- [Home Assistant Fully Kiosk Browser 集成](https://www.home-assistant.io/integrations/fully_kiosk/)
