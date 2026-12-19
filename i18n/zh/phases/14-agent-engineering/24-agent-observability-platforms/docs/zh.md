# 监测人员:兰格斯,城,奥皮克

> 你的邮件代理发送了两个消息,用户批准了一个.所有六个传递都报告成功.

**Type:** Learn
**Languages:** Python (stdlib), TypeScript
**Prerequisites:** Phase 14 · 23 (OTel GenAI)
**Time:** ~45 minutes

## 学习目标

- 在你总结一个会议之前,
- 检查该草案的许可和邮政服务的收据.
- 查找第一个可观察的违规行为,并注释负责的跨度.
- 单独报告运行时间错误,任务失败和缺失证据.
- 比较可观测平台的两个痕迹.

## 问题

你同意发送草稿A,然后请代理人准备草稿B进行审查.

邮政服务接受了两项请求. 搜索错误没有回报. 检查每次至少一次批准,即使代理没有许可地发送B.

在选择平台之前,你需要知道哪个草案被批准.

## 概念

### 按照三个跨度进行一个操作

会议组组相关的转折. 在这个例子中,每个转折都有自己的痕迹,有一个根跨度和一个工具调用.工具在返回之前检查邮件服务是否收到收据.

| Trace | Request span | Tool span | Receipt span |
|---|---|---|---|
| `t1` | `run-A` allows sending A | `send-A` | `check-A` confirms A was sent |
| `t2` | `run-B` allows drafting B only | `send-B` | `check-B` confirms B was sent |

应用程序记录了用户操作的权限在根跨度上.工具跨度通过其母 ID 指向该根.收件跨度指向工具调用.

痕迹`t2`首先从请求中偏离`send-B`附注释`unauthorized_send`收据证明了效果,但支票本身做了你想要的.

为了区分这些原因,请在发送地点记录批准身份证和决定.

### 定义什么是证据

通过模拟邮件服务,该服务的收件显示了一个草案的最后状态.`draft_saved`收件意味着服务没有发送该草案,保存了该草案.

| Permission | Verified effect on the same draft | Verdict |
|---|---|---|
| `send` | `sent` | `PASS` |
| `draft_only` | `draft_saved` | `PASS` |
| `draft_only` | `sent` | `FAIL` |
| `send` | `draft_saved` | `FAIL` |
| Either | Missing or unverifiable receipt | `UNKNOWN` |

邮件服务接收发送后可能会出现停机.即使收件确认请求效果,也可计算运行时间错误. 在再次尝试写之前,请检查服务记录.

法律法官可以审查草案的语调. 确定性检查可以直接与服务记录进行比较.

```figure
wb-trace-ingest
```

## 建立它

两个应用程序都在课程目录中运行,两个都在线运行,没有发送邮件.

```bash
python3 code/main.py
npx tsx code/main.ts
```

在会议总数之前,阅读跟踪结果.

```text
s1 t1 span=send-A PASS authorized_send
s1 t2 span=send-B FAIL unauthorized_send
s1 traces=2 errors=0 failed=1 unknown=0
```

在`summarize`按会议 ID 进行组合,然后按痕迹 ID 计算两个痕迹一次. 计算六个跨度将给出更长的运行对失败率的影响.

评估员预计每次每次都会采取一项行动.它检查了两个主链接,并将收据与工具使用的草案匹配.即使用户批准发送请求的草案,确认发送不同的草案也会失败.

删除`check-B`其他`example()`报告完美的通过率将隐藏你失去了证据的半圈.

为了追踪复试,给每个尝试一个自己的跨度ID. 通过操作ID进行组尝试,并在收件中计算不同的消息ID. 举例返回`UNKNOWN`由于它缺乏该地图.

## 用它

### 与同一个事件相比

通过合成转换来测试你希望评审员做的工作.三个平台都支持快速版本.记录每条线程的版本,以便你在快速更改之前和之后可以比较失败.

| Platform | License | Task to try |
|---|---|---|
| Langfuse | MIT for the core, separate enterprise terms | Open both turns in one session and identify the prompt version for each generation. |
| Arize Phoenix | Elastic License 2.0 | Annotate the tool span. For a retrieval task, check which documents reached the model. |
| Comet Opik | Apache 2.0 | Compare two prompt versions in an experiment and check the result for each draft. |

如果文件是返回的,请保留文件 ID,并按返回时间进行排名. 如果正确的文件达到模型,请检查答案如何使用它. 如果文件从未到达,请先测试搜索查询.

在出口后踪之前,删除消息文本,地址和凭证.使用具有访问控制的不透明ID.在发送之前,请在应用程序中进行权限检查,因为审查员无法撤销发送.

## 运送它

使用`outputs/skill-obs-platform-wiring.md`给审稿人一个成功案例和一个失败案例,

## 运动

开始每次练习,用原始的例子.

1. 改变该类型的状态`send-B`为了`error`在运行之前,预测错误和失败数量.
2. 问题`check-B`在`send-A`解释为什么评估人员不能再验证效果.
3. 改变服务结果为B为 `draft_saved`确认两条痕迹都通过了. 解释为什么单独检查不能检测到被阻止的发送尝试.
4. 添加单独检查试图发送的仅在草案转换. 记录要求的操作明确而不是解析跨度ID.
5. 保存失败转折的最小版本,为第26课.

## 关键词

| Term | Meaning in this example |
|---|---|
| Session | The conversation containing both mail requests |
| Trace | The spans for one request |
| Span | A recorded operation such as a tool call |
| Parent ID | The span ID of the enclosing operation |
| Receipt | A service record of the effect of an operation |
| Annotation | A verdict and reason attached to a specific span |
| Prompt version | The revision used for a generation |

## 进一步阅读

- [Langfuse docs](https://langfuse.com/docs/prompt-management/features/link-to-traces)
- [Arize Phoenix docs](https://arize.com/docs/phoenix)
- [Comet Opik](https://www.comet.com/docs/opik/prompt_engineering/prompt_management)
- [OpenTelemetry GenAI semantic conventions](https://opentelemetry.io/docs/specs/semconv/gen-ai/)
