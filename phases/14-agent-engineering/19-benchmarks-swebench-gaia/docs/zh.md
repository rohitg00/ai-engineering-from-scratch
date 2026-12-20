# 基準：SWE-bench、GAIA、AgentBench

> 2026 年有三個基準錨定著代理評測。SWE-bench 測程式碼修補。GAIA 測通才型的工具使用。AgentBench 測跨環境的推理。要知道它們的組成、它們的汙染故事，以及它們沒有在量什麼。

**類型：** 學習
**程式語言：** Python (stdlib)
**先修單元：** 階段 14 · 06（工具使用）
**時間：** 約 60 分鐘

## 學習目標

- 說出 SWE-bench 的測試執行框架（FAIL_TO_PASS），並解釋它為何以單元測試為閘門。
- 解釋 SWE-bench Verified（OpenAI，500 項任務）為何存在，以及它移除了什麼。
- 描述 GAIA 的設計：對人類簡單、對 AI 困難；三個難度等級。
- 說出 AgentBench 的八個環境，以及它對開源 LLM 的主要阻礙。
- 摘要 SWE-bench+ 的汙染發現，以及它的意涵。

## 問題所在

排行榜告訴你哪個模型在某一個基準上勝出。它們沒告訴你：

- 那個基準是否被汙染（解答落在訓練資料裡、測試外洩）。
- 那個基準量的是不是你在意的東西（程式碼 vs 瀏覽 vs 通才）。
- 那個評估器是否穩健（AST 比對、狀態檢查、人工審查）。

在你引用任何數字之前，先認識這三個錨定基準與它們的失敗模式。

## 核心概念

### SWE-bench（Jimenez 等人，ICLR 2024 口頭報告）

- 來自 12 個熱門 Python 儲存庫的 2,294 個真實 GitHub issue。
- 代理拿到：修復前那個 commit 的程式庫 + 自然語言的 issue 描述。
- 代理產出：一份修補。
- 評估器：套用修補、跑該儲存庫的測試套件。這份修補必須把 FAIL_TO_PASS 測試翻過來（原本失敗，現在通過），而且不能弄壞 PASS_TO_PASS 測試。

SWE-agent（Yang 等人，2024）發布時打到 12.5%，靠的是強調代理與電腦之間的介面（檔案編輯器指令、模型讀得懂的搜尋語法）。

### SWE-bench Verified

OpenAI，2024 年 8 月。人工策展的 500 項任務子集。移除了語意含糊的 issue、不可靠的測試，以及修法本身就不清楚的任務。要問「你的代理出得了真正的修補嗎？」，這是首選基準。

### 汙染

- SWE-bench 中超過 94% 的 issue 早於多數模型的知識截止日。
- **SWE-bench+** 發現，成功的修補中有 32.67% 是 issue 文字裡就外洩了解答（模型在描述裡看到了修法），另有 31.08% 因測試覆蓋薄弱而可疑。
- Verified 比較乾淨，但不是完全沒有汙染。

實務意涵：一個在 SWE-bench 上拿 50% 的模型，在 SWE-bench+ 上可能只有 35%。只要你宣稱 SWE-bench 表現，就一律兩個都報。

### GAIA（Mialon 等人，2023 年 11 月）

- 466 道題；其中 300 道保留給 huggingface.co/gaia-benchmark 上的私有排行榜。
- 設計哲學：「對人類概念上簡單（92%），對 AI 卻很難（帶外掛的 GPT-4：15%）。」
- 測推理、多模態、網頁、工具使用。
- 三個難度等級；等級 3 需要跨模態的長工具鏈。

要量「通才能力」時就跑 GAIA。別跟程式碼專屬的基準混為一談。

### AgentBench（Liu 等人，ICLR 2024）

- 8 個環境，涵蓋程式碼（Bash、DB、KG）、遊戲（Alfworld、LTP）、網頁（WebShop、Mind2Web）與開放式生成。
- 多輪，每個切分約 4k-13k 輪。
- 主要發現：長期推理、決策與指示遵循，是開源 LLM 追上商用模型的阻礙。

### 這些沒有在量什麼

- 真實世界的運維成本（詞元、牆鐘時間）。
- 對抗條件下的安全行為。
- 在你自己領域上的表現（用你自己的評測，第 30 課）。
- 尾端失敗（基準取平均；生產維運者在意的是最糟的那 1%）。

### 做基準測試在哪裡會出錯

- **執迷於單一數字。** SWE-bench 50% 告訴你的，比 P50/P75/P95 的成本 + 步數分布還要少。
- **被汙染的宣稱。** 報 SWE-bench 卻不提 Verified 或 SWE-bench+，是誤導。
- **拿基準當開發目標。** 為基準最佳化會偏離生產環境中的實用性。

```figure
ae-swebench-gate
```

## 動手實作

`code/main.py` 實作一個玩具版、類 SWE-bench 的執行框架：

- 合成的修臭蟲任務（3 項）。
- 一個腳本化的「代理」，負責提出修補。
- 一個測試執行器，檢查 FAIL_TO_PASS（臭蟲現在修好了）與 PASS_TO_PASS（沒弄壞任何東西）。
- 一個 GAIA 式的難度分類器，依問題分解的深度判定。

跑它：

```
python3 code/main.py
npx tsx code/main.ts
```

輸出顯示逐任務與逐難度的解決率，並把評估器規則具體化。

## 框架應用

- **SWE-bench Verified** 給寫程式代理。永遠要報 Verified 的分數。
- **GAIA** 給通才代理。用私有排行榜那個切分。
- **AgentBench** 給跨環境比較。
- **自訂評測**（第 30 課）給你產品真正的形狀。

## 產出交付

`outputs/skill-benchmark-harness.md` 會替任何「程式庫—任務」配對搭出一個 SWE-bench 式的執行框架，帶 FAIL_TO_PASS／PASS_TO_PASS 閘門。

## 練習

1. 把這個玩具執行框架移植到一個真實儲存庫上（挑你自己的一個）。替已知的臭蟲寫 3 個 FAIL_TO_PASS 測試。
2. 加一個步數指標。在你那 3 項任務上，每次解決要花幾個代理步驟？
3. 讀 SWE-bench+ 論文。實作一個解答外洩檢查（把 issue 文字拿去跟 diff 做樣式比對）。
4. 從公開切分下載一道 GAIA 題目。追一遍 GPT-4 等級的代理會怎麼做。它需要哪些工具？
5. 讀 AgentBench 的逐環境細分。哪個環境最貼近你的產品表面？那裡的「SOTA」長什麼樣子？

## 關鍵術語

| 術語 | 大家怎麼說 | 實際是什麼意思 |
|------|----------------|------------------------|
| SWE-bench | 「寫程式代理的基準」 | 2,294 個 GitHub issue；修補必須把 FAIL_TO_PASS 測試翻過來 |
| SWE-bench Verified | 「乾淨版的 SWE-bench」 | 500 項人工策展的任務，OpenAI 出品 |
| FAIL_TO_PASS | 「修好閘門」 | 原本失敗、修補後必須通過的測試 |
| PASS_TO_PASS | 「不回歸閘門」 | 原本通過、之後仍必須通過的測試 |
| GAIA | 「通才基準」 | 466 道對人類容易、對 AI 困難的多工具題目 |
| AgentBench | 「多環境基準」 | 8 個環境；長時程多輪 |
| 汙染 | 「訓練集外洩」 | 基準任務出現在模型訓練資料裡 |
| SWE-bench+ | 「汙染稽核」 | 在成功的 SWE-bench 修補中發現 32.67% 的解答外洩 |

## 延伸閱讀

- [Jimenez et al., SWE-bench (arXiv:2310.06770)](https://arxiv.org/abs/2310.06770) —— 那個原始基準
- [OpenAI, SWE-bench Verified](https://openai.com/index/introducing-swe-bench-verified/) —— 策展過的子集
- [Mialon et al., GAIA (arXiv:2311.12983)](https://arxiv.org/abs/2311.12983) —— 通才基準
- [Liu et al., AgentBench (arXiv:2308.03688)](https://arxiv.org/abs/2308.03688) —— 多環境套組
