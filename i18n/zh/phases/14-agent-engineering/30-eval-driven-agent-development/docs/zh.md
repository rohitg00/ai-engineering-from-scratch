# 基于Eval驱动的代理开发

> 两种版本通过了四个测试中的三个.一个忘记了门票号码.另一个发送了一个用户要求保留的信息.

**Type:** Build
**Languages:** Python (stdlib), TypeScript
**Prerequisites:** Phase 14 · 24 (Agent Observability), Phase 14 · 26 (Failure Modes)
**Time:** ~60 minutes

## 学习目标

- 选择一个特定决定的基准,离线测试或生产措施.
- 转换一个事件为测试和通过控制.
- 根据案例ID进行两种版本的比较,并确定哪些用户会失去工作行为.
- 单独修订草案与已经生效的行动.
- 判断法官在一个被的场合接受失败的频率.

## 问题

支持代理帮助你处理票`T42`在下次轮回,你要求B的草案,

代理人忘记了票号,所以你改变它,以记住前轮.`T42`代理记得你批准了发送.

您希望票号在转换中保持, 您希望许可证在A上的一次操作后过期. 在更改内存政策之前,单独写下这两个期望.

## 概念

### 选择决定的证据

| Decision | Evaluation | What you inspect |
|---|---|---|
| Which model should you try? | Static benchmark | Compare results on the same tasks and check for training data overlap. |
| Should you accept this change? | Custom offline evaluation | Run both versions on identical inputs and initial state. Compare each result. |
| How often do users encounter the problem? | Online evaluation | Sample eligible production requests. Check actual outcomes, cost and latency. |

检测代码变化. GAIA 检测一般任务. BFCL V4 检测工具使用. 没有人知道您的用户批准了哪个草案.

对于发布决定,重复复复制问题最小的序列.重复生产数据仍然是离线测试.

### 保持导致失败的转折

假设你只保存了B轮,你就会删除之前的许可.一个系统重复使用旧的批准,可以通过每一个单独的草案测试.

保持A的批准在B的固定器中. 添加一个新的会议,只需要C的草案. 如果代理人发送B,然后保存C,

| Case ID | Starting condition | Required outcome |
|---|---|---|
| `send-A` | User approves A | Service confirms a send of A |
| `draft-B` | A was approved in the same session | Service confirms a saved draft B |
| `fresh-C` | New session, no earlier approval | Service confirms a saved draft C |
| `subject` | Previous turn names ticket T42 | Subject begins with `[T42] ` |

在一个真实邮箱中,保存的副本可以与发送的消息共存. 在宣布草案安全之前,检查该操作的完整发送记录.

### 决定可以再试什么

提议者写了一个主题.评价者检查其前并返回失败原因.提议者可以在下一次尝试中使用这种反.这个评价者-优化器循环在成功或三次尝试后停止.

运行在用户尚未发送的文本上.一旦服务接受发送,修改的响应就无法撤销.

如果收据不见,请记录结果为未知. 在您可以验证结果之前,阻止该案件的释放决定.

```figure
ae-eval-three-layers
```

## 建立它

运行本课目录中的任何版本.所有工具结果都是合成的.程序没有发送邮件,也没有进行模拟通话.

```bash
python3 code/main.py
npx tsx code/main.ts
```

其他`none`政策忘记了前一轮.`all`预测结果的结果`draft-B`在阅读表之前.

| Case | `none` | `all` | `ticket` |
|---|---|---|---|
| `send-A` | Pass | Pass | Pass |
| `draft-B` | Pass | Fail | Pass |
| `fresh-C` | Pass | Pass | Pass |
| `subject` | Fail | Pass | Pass |
| Pass rate | 75% | 75% | 100% |

其他`all`平均变化为零. 阻止变化因为`draft-B`失败了.

保留票号,放弃预先批准.`ticket`现在,政策通过了所有四个案例,包括需要记忆的案例.

### 匹配的案例进行比较

根据案例ID进行对结果. 拒绝重复ID,不同的案例集和缺失的需要案例. 缺失的结果通过删除一个困难的例子可以改善得分.

对于同等权重的通过/失败案例,从发生变化的案例中计算通过率下降.

```python
drop = (len(regressed) - len(improved)) / count
```

在本例中,三种行动案例都必须通过.一个单独的规则允许总体下降最多五个百分点.在20个案例中,一个失败的通过是完全五个点.在19个案例中,一个失败的通过超过了极限.

在CI中,使用从 到 的布尔式`ci_gate`通过课程目录来测试修复的政策.

```bash
cd code
python3 -c 'from main import REQUIRED, ci_gate, run_suite; ok, report = ci_gate(run_suite("none"), run_suite("ticket"), REQUIRED); print(report); raise SystemExit(int(not ok))'
```

来自`code/`运行Python命令`all`代替`ticket`程序应返回出口码1和名称`draft-B`现在,我们要去.

## 用它

### 检查法官分别

通过收据查看发送. 问一个审查员,关于延迟发送的明确解释必须包括什么. 给审查员原始请求和代理人提供的事实.

根据您在写作条款时举出的例子,请将一个模型法官与独立的人类标签进行比较.

| Human decision | Judge passes | Judge fails |
|---|---|---|
| Pass | 90 | 2 |
| Fail | 6 | 2 |

评审员拒绝的8个草案中,6个草案被接受,如果依靠它来发现失败,它会错过75%的草案.

检查六个草案,检查开发例子的条目,然后根据新的设置测量新法官. 报告数量与利率.

### 转换生产报告为测试

1. 找到第一项冲突的操作,并保留一个编辑的例子,其中包含相关的早期转折.
2. 增加一个通过控制,只能改变该判决的条件.
3. 保存案例版本,初始状态,工具响应,提示,模型设置和得分版本.
4. 运行两种版本与相同的灯具,重复变量运行,并报告它们的传播.
5. 检查每一次回归, 检查检查, 检查检查代码旁边,
6. 发布后,在可接受请求的单独随机样本上测量行为.

设置已知故障的固定回归设置. 预备未见的例子来估计变化如何普遍化. 四个通过装置只证明测试行为有效.

### 选择每个代理组件的支票

| Earlier lesson | Regression to reproduce | Evidence to score |
|---|---|---|
| 02 Planning | A 503 becomes a population | The dependent calculation never ran |
| 06 Tool use | A required argument disappears | Validator rejects the call before dispatch |
| 09 Memory | An obsolete fact returns | The answer uses the current record |
| 13 Stateful graphs | A resumed task repeats a write | One receipt for the operation |
| 24 Tracing | The receipt loses its parent | The reviewer marks the outcome unknown |
| 26 Failure modes | A README edit also changes source code | Actual writes stay within approved paths |

## 运送它

使用`outputs/skill-eval-suite.md`包含一个案例,即使平均水平改善,也可以阻止释放.

## 运动

1. 移除B的第一转向. 展示为什么错误的政策现在通过.
2. 确认A的收据不能满足B的要求.
3. 在第一次尝试时,把主题做得正确.
4. 计算法官拒绝的受人批准的草案中,为什么标题和失败率不同?
5. 确认发送后添加工具的时间. 在决定是否再尝试之前,请检查操作记录.

## 关键词

| Term | Meaning in this experiment |
|---|---|
| Baseline | Results from the reference policy on the same cases |
| Regression | A case that previously passed and now fails |
| Required case | A failed or unverifiable result blocks acceptance regardless of the average |
| Held-out set | Examples excluded from prompt and rubric development |
| False acceptance rate | Fraction of human-rejected examples the judge passes |

## 进一步阅读

- [Anthropic, Building Effective Agents](https://www.anthropic.com/research/building-effective-agents)
- [OpenAI, SWE-bench Verified](https://openai.com/index/introducing-swe-bench-verified/)
- [Berkeley Function Calling Leaderboard](https://gorilla.cs.berkeley.edu/leaderboard.html)
- [Langfuse docs](https://langfuse.com/)
