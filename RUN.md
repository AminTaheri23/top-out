# Top Out

Run `npx ga serve top-out` from the workspace (or `npx ga serve .` inside this folder) and open
the printed URL. Any static server that serves `game/index.html` works. Add `?lang=en` or
`?lang=zh-CN` to pick the language, or use the language button at the bottom of the screen; it
keeps your climb. A run takes about eight minutes.

**Goal:** top out the boulder before the light runs out (50 moves).

**How it plays**

- Your climber only tries holds they *believe* they can do. Those holds glow. Each label shows
  the grade, the odds of sticking it, and what a send or a fall would do to belief.
- Holds marked *not yet* are within reach, with real odds, but above your belief. The climber
  will not try them. Grow belief and they light up.
- Belief grows most from sends at the edge of what you believe. Easy sends teach nothing.
- On the ground you can slide the crash pad, watch Mo project her climb, or ask Vera for a cheer.
  Each label says what it will do.
- Pump builds as you climb. Shake out on a big hold (a jug) or jump down. A high fall with no
  pad below can roll your ankle and end the day; the Ankle meter warns you first.
- Three falls in a row put you in a slump. Waiting does not end it. One small send does.

Every action spends one move of light, including resting.

# 登顶

在工作区运行 `npx ga serve top-out`（或在本文件夹里运行 `npx ga serve .`），打开终端显示的链接。
也可以用任意静态服务器打开 `game/index.html`。在网址末尾加上 `?lang=zh-CN` 或 `?lang=en`
选择语言，也可以点屏幕底部的语言按钮切换，当前这一趟不会丢。一局大约八分钟。

**目标：** 天光用完之前（50 步）登上巨石顶端。

**玩法**

- 攀岩者只会去抓自己*相信*够得着的岩点，这些岩点会发光。标签上有难度、抓稳的几率，以及抓住或掉下会让信心怎样变化。
- 标着“还不敢”的岩点够得着，几率也是真的，只是超出了你的信心，攀岩者不会去试。信心长起来，它们就会亮。
- 在信心边缘抓住岩点，信心涨得最多。太容易的岩点学不到东西。
- 站在地上时，可以挪垫子、看小莫爬，或请维拉打气。每个按钮都写着它会带来什么。
- 越爬前臂越酸胀。到大把手上抖手放松，或者跳下来。在高处、下面没垫子时摔下，可能扭伤脚踝，这一天就结束了；“脚踝”会先提醒你。
- 连续三次掉下来会陷入低谷。干等没用，抓住一个简单的岩点就能走出来。

每个动作都花一步天光，休息也一样。
