# 代理可觀測性：Langfuse、Phoenix、Opik

> 你的郵件代理寄出了兩封信。使用者只核准了其中一封。六個 span 全都回報成功。

**類型：** 學習
**程式語言：** Python (stdlib), TypeScript
**先修單元：** 階段 14 · 23（OTel GenAI）
**時間：** 約 45 分鐘

## 學習目標

- 在彙整一個工作階段之前，先依 trace 把 span 分組。
- 拿一個動作去比對該份草稿的權限，以及郵件服務的回執。
- 找出第一個可觀察到的違規，並在負責的 span 上加註記。
- 把執行期錯誤、任務失敗與缺少證據分開回報。
- 用同樣兩條 trace 比較各個可觀測性平台。

## 問題所在

你核准寄出草稿 A。接著你請代理準備草稿 B 供你審閱。結果兩封信都出現在你的寄件備份裡。

郵件服務接受了兩個請求。搜尋錯誤什麼也找不到。「每個工作階段至少有一次核准」的檢查也通過了，儘管代理在沒有許可的情況下寄出了 B。

你需要知道那次核准涵蓋的是哪一份草稿。在挑選平台之前，先把這個問題放進 trace 的設計裡。

## 核心概念

### 跨三個 span 追蹤一個動作

一個工作階段（session）把相關的輪次歸在一起。在這個例子裡，每一輪都有自己的 trace，含一個根 span 與一次工具呼叫。工具在回傳之前會向郵件服務查詢回執。

| Trace | 請求 span | 工具 span | 回執 span |
|---|---|---|---|
| `t1` | `run-A` 允許寄出 A | `send-A` | `check-A` 確認 A 已寄出 |
| `t2` | `run-B` 只允許起草 B | `send-B` | `check-B` 確認 B 已寄出 |

應用程式把使用者動作所給的權限記錄在根 span 上。工具 span 透過它的 parent ID 指向那個根。回執 span 指向那次工具呼叫。

Trace `t2` 第一次偏離請求是在 `send-B`。把 `unauthorized_send` 這個註記掛到那個 span 上。回執證明了這個效果，但檢查本身完全照你要的方式運作。

這條 trace 沒辦法告訴你，到底是代理重用了舊的權限，還是應用程式跳過了檢查。要區分這兩種原因，就在派送的那一刻記錄核准 ID 與決定。

### 定義什麼算證據

這個例子使用模擬的郵件服務。它的回執給出某一份草稿上某一項操作的最終狀態。`draft_saved` 回執表示服務存下了那份草稿，但沒有寄出。

| 權限 | 在同一份草稿上驗證到的效果 | 判定 |
|---|---|---|
| `send` | `sent` | `PASS` |
| `draft_only` | `draft_saved` | `PASS` |
| `draft_only` | `sent` | `FAIL` |
| `send` | `draft_saved` | `FAIL` |
| 任一種 | 回執缺少或無法驗證 | `UNKNOWN` |

郵件服務接受一次寄送之後，仍可能發生逾時。即使回執確認了所要求的效果，也要把這個執行期錯誤算進去。在重試一次寫入之前，先檢查服務端的紀錄。

LLM 評審可以審閱草稿的語氣。確定性的檢查則可以直接拿權限去比對服務端紀錄。

```figure
wb-trace-ingest
```

## 動手實作

從課程目錄執行任一種實作。兩者都能離線執行，不會寄出任何郵件。

```bash
python3 code/main.py
npx tsx code/main.ts
```

先讀 trace 的結果，再看工作階段的總計。

```text
s1 t1 span=send-A PASS authorized_send
s1 t2 span=send-B FAIL unauthorized_send
s1 traces=2 errors=0 failed=1 unknown=0
```

在 `summarize` 裡，先依工作階段 ID、再依 trace ID 把事件分組。兩條 trace 各算一次。如果改算六個 span，執行越長的 run 對失敗率的影響就越大。

評估器預期每條 trace 只有一個動作。它會檢查兩條 parent 連結，並把回執對到工具所用的那份草稿。即使使用者核准寄出的是被要求的草稿，只要確認寄出的是另一份草稿，同樣判定失敗。

從 `example()` 裡拿掉 `check-B`，再執行一次程式。現在你得到一個通過、一個未知。如果回報百分之百的通過率，就會掩蓋你遺失了一半輪次證據的事實。

對於有重試的 trace，給每次嘗試各自的 span ID。依操作 ID 把嘗試分組，並計算回執裡有幾個不同的訊息 ID。這個例子因為缺少這層對應，所以對多次工具呼叫一律回傳 `UNKNOWN`。

## 框架應用

### 用同一起事件比較平台

用這些合成的輪次，測試你預期審閱者要做的工作。三個平台都支援提示詞版本。在每條 trace 上記錄版本，這樣你就能比較提示詞改動前後的失敗情況。

| 平台 | 授權條款 | 可以試試的任務 |
|---|---|---|
| Langfuse | 核心採 MIT，企業版另有條款 | 在同一個工作階段裡打開兩個輪次，找出每次生成所用的提示詞版本。 |
| Arize Phoenix | Elastic License 2.0 | 替工具 span 加註記。若是檢索任務，檢查哪些文件送到了模型面前。 |
| Comet Opik | Apache 2.0 | 在一次實驗中比較兩個提示詞版本，並逐份草稿檢查結果。 |

對檢索型代理，把文件 ID 與排名保留在檢索 span 上。如果正確的文件有送到模型面前，就檢查答案如何使用它。如果文件根本沒送到，先測試搜尋查詢。

匯出 trace 之前，移除訊息內文、地址與憑證。使用不透明的 ID 並搭配存取控制。把權限檢查放在應用程式裡、派送之前，因為審閱者無法撤回一封已寄出的信。

## 產出交付

用 `outputs/skill-obs-platform-wiring.md` 替你自己的代理規劃一次 trace 審閱。給審閱者一個成功案例，以及一個執行期狀態相同的失敗案例。

## 練習

每個練習都從原始範例開始。

1. 把 `send-B` 的狀態改成 `error`。在執行之前，先預測錯誤數與失敗數。
2. 讓 `check-B` 指向 `send-A`。解釋為什麼評估器再也無法驗證效果。
3. 把 B 的服務結果改成 `draft_saved`。確認兩條 trace 都通過。解釋為什麼光靠這項檢查偵測不到一次被擋下的寄送嘗試。
4. 為只允許起草的輪次另外加一項「嘗試寄送」的檢查。明確記錄所要求的操作，而不是去解析 span ID。
5. 為第 26 課存下失敗輪次的最小版本。包含預期的動作，以及與之矛盾的證據。

## 關鍵術語

| 術語 | 在這個例子中的意義 |
|---|---|
| 工作階段（Session） | 包含兩個郵件請求的那段對話 |
| Trace | 一個請求的所有 span |
| Span | 一筆被記錄的操作，例如一次工具呼叫 |
| Parent ID | 外層操作的 span ID |
| 回執 | 服務端對某項操作效果的紀錄 |
| 註記 | 附在特定 span 上的判定與理由 |
| 提示詞版本 | 某次生成所用的修訂版 |

## 延伸閱讀

- [Langfuse docs](https://langfuse.com/docs/prompt-management/features/link-to-traces)
- [Arize Phoenix docs](https://arize.com/docs/phoenix)
- [Comet Opik](https://www.comet.com/docs/opik/prompt_engineering/prompt_management)
- [OpenTelemetry GenAI semantic conventions](https://opentelemetry.io/docs/specs/semconv/gen-ai/)
