# 复制和计划和执行:离合规规划

> 你的代理人报告人口503百万,搜索失败,下一个工具圆了错误代码.

**Type:** Build
**Languages:** Python (stdlib), TypeScript
**Prerequisites:** Phase 14 · 01 (Agent Loop)
**Time:** ~60 minutes

## 学习目标

- 解释一个单独的规划器减少输入代币的数量.
- 建立一个计划,并按照依赖顺序执行步骤.
- 根据未能搜索而进行的计算,并保持独立的结果.
- 决定什么时候一个新的观察需要一个不同的计划.
- 解释合成计划在培训网络代理人的作用.

## 问题

您需要法国首都的地铁人口, 圆到近一个百万.

写第二个查询为`population of #E1`如果第一次搜索返回巴黎,执行官可以填补城市,

现在假设第二次搜索返回了`error: 503 unavailable`取出第一个数字的函数将会绕503 左右.`503 million`计算似乎是成功的.

执行者知道计算需要的结果,

## 概念

### 三个角色

雷沃计划器在看到任何观测之前选择工具.它生成了一个指导的循环图 (DAG).每个步骤都命名了一个工具及其论据.

| Role | Input | Output |
|------|-------|--------|
| Planner | User question | Plan with references such as `#E1` |
| Workers | Tool arguments with resolved references | Evidence or a failure for each step |
| Solver | Question, plan and worker results | Answer with any missing facts marked unavailable |

执行器访问每个步骤,其依赖性.独立的步骤可以并行运行.演示程序运行它们顺序,以便您可以检查每个决定.

### 代币成本

在一个保持完整历史的ReAct循环中,模型在每次后转时都会再次阅读每个观察.如果每个步骤添加相同的文本量,所有转折的总输入将在四旋翼上增长.

雷沃可以使用一个模拟调用来规划,一个用于解决. 在这个例子中,工人不需要模拟调用.

[Table 2 of the ReWOO paper](https://arxiv.org/pdf/2305.18323#page=7)在HotpotQA上报告了以下结果.

| Method | Average tokens | Accuracy |
|--------|---------------:|---------:|
| ReAct | 9,795.1 | 40.8% |
| ReWOO | 1,986.2 | 42.4% |

在此实验中,ReWOO使用了约五分之一的代币.准确性增加了1.6个百分点.将这种收益分为原始的40.8%以获得3.9%的相对改善.

### 失败的步骤和被阻断的步骤需要不同的修复

如果人口搜索失败,请查看搜索服务. 如果圆圈从来没有运行,因为输入缺失,重新尝试圆圈函数不能帮助.

存储每个结果`results`仅复制成功值`evidence`步骤只能运行当它使用的每个引用都出现在该地图中.

如果报告需要一个圆的人口和第二个城市,仅仅找到第二个城市就无法完成报告.

### 调制剂蒸

规划者在任何工具运行之前看到问题.因此,你可以从一个较小的模型中训练一个较大的模型,然后从一个更大的模型中计划对.

### 计划和执行

一个固定计划在一个新的结果只改变一个参数时就能发挥作用.一个重新规划者可以在结果改变任务时改变步骤本身.

假设你需要城市范围内的人口,搜索返回地铁地区估计. 呼叫成功,单位匹配. 你仍然需要一个不同的来源,

### 计划和行动

计划和行动训练一个规划师进行更长的任务,如网络导航.它从举例行动序列中生成计划.执行者然后使用计划来选择单个行动.

### 什么时候选择哪个

| Pattern | When |
|---------|------|
| ReAct | You need each observation to choose the next action |
| ReWOO | You know the dependencies before the first tool call |
| Plan-and-Execute | Some results require a change to the remaining steps |
| Plan-and-Act | You can train on long web or mobile action sequences |
| Tree of Thoughts | You can compare several candidate paths before choosing one (Lesson 04) |

单次查找和总结,请直接联系工具.

```figure
rewoo-plan
```

## 建立它

运行从课程目录中执行任何一个.

```bash
python3 code/main.py
npx tsx code/main.ts
```

首先使用模拟的地铁人口`11.2 million`欧洲1发现巴黎,欧洲2查询其人口,欧洲3将结果推向`11 million`演示比较两个执行策略的字符数量. 演示数量取决于演示如何格式化提示.

预测哪些工具会运行,然后你读取了痕迹.

```text
FAILED LOOKUP
  E1 -> Paris
  E2 -> error: 503 unavailable
  E3 -> blocked: E2
  E4 -> Berlin
```

解决器报告巴黎,并标记了人口不可用.

演示器保留了前`error:`在您的工具中,返回一个单独的状态字段,以便普通文本无法改变执行状态.

圆函数也检查了单元. 改变失败的搜索以返回`HTTP 503`现在 E2 返回一个字符串,该字符串被注册表接受. E3 运行并拒绝错误输入.

### 检查电话

执行你的测试.

```bash
python3 -m unittest discover -s code/tests -v
npx tsx --test code/tests/evidence.test.ts
```

两种失败案例都产生相同的最终答案.测试检查E3在第一例中收到零通话,第二例中收到一通话.只读到最终答案的测试会错过不必要的工具通话.

## 用它

保持每一个计算中使用的输入的ID和修改.如果一个源纠正E2,标记E3和E3中衍生的任何结果为过时.保持E1和E4如果它们自己的输入仍然有效.

如果稍后尝试发送报告,请先查看发送记录. 截止时间会导致发送不确定,重复电话可能会发送第二份.

## 运送它

使用`outputs/skill-rewoo-planner.md`检查如果搜索失败,哪些步骤仍然可以运行.

## 运动

1. 添加E5来结合E3和E4的结果. 检查一个失败的E2是否阻止E3和E5而E4仍然运行.
2. 开始一个成功的四步计划.`11.2 million metro`为了`11.8 million metro`检查资本查询是否再次运行.
3. 需要一个城市人口而不是地铁估计, 当来源返回错误的地理区域时, 决定重新规划者必须改变什么.
4. 随着时间的推移,与连续版本进行独立搜索.
5. 较小模型和较大的老师的计划,单独计算不合适的参考和不必要的工具调用.

## 关键词

| Term | Meaning |
|------|---------|
| ReWOO | Reasoning Without Observation. The planner specifies calls before workers collect results. |
| Plan-and-Execute | An executor runs planned steps and can request a revised plan. |
| Plan-and-Act | A planner trained on synthetic plans guides the actions of an executor. |
| Evidence reference | A placeholder such as `#E1` for the successful result of a named step. |
| Planner distillation | Training a smaller planner on plans produced by a larger model. |
| Blocked step | A step the executor skips because a required input is unavailable. |

## 进一步阅读

- [Xu et al., ReWOO: Decoupling Reasoning from Observations (arXiv:2305.18323)](https://arxiv.org/abs/2305.18323)
- [Erdogan et al., Plan-and-Act (arXiv:2503.09572)](https://arxiv.org/abs/2503.09572)
- [LangGraph Plan-and-Execute tutorial](https://docs.langchain.com/oss/python/langgraph/overview)
- [Anthropic, Building Effective Agents](https://www.anthropic.com/research/building-effective-agents)
