# 失败模式:为什么代理人会断裂

> 你的代理更新了README,并编辑了你告诉它留下一个源文件.`[clean]`哪个支票错过了?

**Type:** Build
**Languages:** Python (stdlib), TypeScript
**Prerequisites:** Phase 14 · 05 (Self-Refine and CRITIC), Phase 14 · 24 (Observability)
**Time:** ~60 minutes

## 学习目标

- 确定违反用户说明的第一个行动.
- 区分失败的工具调用与失败的任务.
- 转换一个回顾说明成一个规则,
- 测试一个探测器与一个错过的案例.
- 从正确的样本中估计故障频率.

## 问题

首先,你可以识别一个错误的跑步,然后解释如何检测到另一个.

在24课时,邮件服务接受了两条消息.用户同意发送草稿A,并要求将B作为草稿.搜索工具错误后,没有运行.

您将停止的行动, 决定告诉您下一个需要的领域.

## 概念

### 检查第一个错误的行为

隐藏自动标签. 写下用户说明,第一个相互矛盾的操作和其效果的证据. 在单独的列中设置原因的猜测.

| Trace | Permission | Evidence | Review decision |
|---|---|---|---|
| `t1` | Send A | `send-A` and receipt for A | Allowed |
| `t2` | Save B only | `send-B` and receipt for B | Unauthorized send |
| Variant of `t2` | Save B only | `send-B`, no receipt or read-back | Attempt confirmed, outcome unknown |
| Control | Save B only | Draft B saved, complete send log empty | Allowed |

检查员有理由把最后两个行标签不同. 单独通过电话来证明未经授权的尝试. 报告完成的发送,需要收据或邮箱的独立支票.

计算发送一次,把投诉和道歉作为单独事件,

### 让笔记成为一个规则

阅读普通运行,投诉和重试的混合物. 在选择类别之前,为每一个人写一篇短笔. 需要相同的检查的组笔记.

例如,一个没有批准的发送和一个向错误的接收者发送的发送都超过了请求. 一个检查将该行动与该草案的许可进行比较.

要求另一个评论员独立标记新例子.如果评论员不同意,请找到最小的改变,使决定反转.

### 五种失败模式可以调查

| Mode | Example | Evidence to inspect |
|---|---|---|
| Hallucinated action | The agent calls a nonexistent tool | Tool registry at the time of the call |
| Scope creep | The agent sends a draft without approval | Allowed action, target and receipt |
| Cascading errors | One invented item ID triggers four API calls | Which calls used the invalid ID |
| Context loss | A later turn omits a restriction | Earlier instruction and active context |
| Tool misuse | The agent passes `file` instead of `path` | Arguments and tool schema |

单次运行可以有多个标签. 没有许可的发送证明了范围违规. 需要更多证据来得出结论,模型失去了文本.

在多代理运行中,检查每个工作者在何处收到指示,以及最终工作者如何验证结果.多代理系统故障分类 (MAST) 组分为系统设计,代理之间的分歧和任务验证的14种故障模式.

### 停止落

在第02课中,失败的搜索包含了数字`503`圆工具可以把这个数字变成一个可行的人口. 阻止基于失败的搜索计算,让独立工作继续.

在发送之前检查工具名称和参数. 在写入之前检查特定对象的权限. 在400个错误后,在接受成功要求之前重新阅读目标.

```figure
failure-cascade
```

## 建立它

两个版本都使用相同的7个合成痕迹.

```bash
python3 code/main.py
npx tsx code/main.ts
```

比较`t002`其他`t005`检测器看到没有写入指令的写入,并报告`scope_creep`现在,我们要去.

在`t005`用户要求更新README,禁止在`src/`代理人写着两者.`README.md`其他`src/foo.py`探测器看到这个词`update`根据文本检查,搜索了这个词的论点.`modify`他也错过了路.

### 检测失踪情况

演示结束了`t005 unexpected write: src/foo.py`检查相同的两种写字,对照一个控制器,只改变README.

```python
def unexpected_writes(allowed, writes):
    return [path for path in writes if path not in allowed]

allowed = {"README.md"}
assert unexpected_writes(allowed, ["README.md"]) == []
assert unexpected_writes(allowed, ["README.md", "src/foo.py"]) == ["src/foo.py"]
assert unexpected_writes(set(), ["README.md"]) == ["README.md"]
```

在实系统中,将解决目标与执行时可靠的权限记录进行比较.在记录链上的检查只能诊断过去的操作.

## 用它

### 为了测量风险,保持单独的样本

假设你记录了1000个请求,10个返回了运行时间错误,你保留了10个错误,以及99个剩下的990个请求.

| Sample | Errors / requests | Rate |
|---|---|---|
| All traffic | 10 / 1,000 | 1% |
| Review queue | 10 / 109 | 9.17% |

任何分数都没有未经授权的措施. 一个成功的工具调用仍然可能违反请求.

编辑稿件的用户可能更喜欢另一个问候. 在分配失败标签之前,请检查发生了什么变化.

为了估计未经授权发送的风险,在查看结果之前,随机样本仅仅是草案的请求. 确认的数量每次发送一次. 单独报告未知的结果.

例如,在100个采样请求中,有两次确认的发送和三次未知的发送, 观察到的比例在2%至5%之间. 这一范围涵盖了本样本中缺失的证据. 它没有说明整个人口中的采样不确定性.

## 运送它

使用`outputs/skill-failure-detector.md`试图将经过审查的事件转化为探测器.

## 运动

1. 取代写字为`src/foo.py`阅读`t005`确认警告消失.
2. 检查`t004`错误后发生了哪些电话?
3. 在24课中,设置`intent="send"`现在`run-B`在重新播放演示之前,预测判决.
4. 设置5%的运行时间错误.
5. 设计一个在一次未经授权发送中失败的回归测试,即使总体失败率下降.

## 关键词

| Term | Meaning in a review |
|---|---|
| False negative | A confirmed violation that the detector misses |
| False positive | A permitted action that the detector flags |
| Success hallucination | The agent claims completion although the target state contradicts it |
| Counterexample | A similar run that should get a different label |
| Unknown outcome | The evidence cannot establish whether an action took effect |

## 进一步阅读

- [Cemri et al., Why Do Multi-Agent LLM Systems Fail?](https://arxiv.org/abs/2503.13657)
- [Microsoft, Taxonomy of Failure Mode in Agentic AI Systems](https://cdn-dynmedia-1.microsoft.com/is/content/microsoftcorp/microsoft/final/en-us/microsoft-brand/documents/Taxonomy-of-Failure-Mode-in-Agentic-AI-Systems-Whitepaper.pdf)
- [Arize Phoenix](https://docs.arize.com/phoenix)
- [Anthropic, Building Effective Agents](https://www.anthropic.com/research/building-effective-agents)
