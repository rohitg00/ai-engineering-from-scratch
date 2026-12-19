# Phát triển chất độc Eval-Driven

> Hai phiên bản vượt qua 3 trong 4 bài kiểm tra, một loại quên số vé, một loại gửi một thông điệp mà người dùng yêu cầu giữ lại như một bản thảo.

**Type:** Build
**Languages:** Python (stdlib), TypeScript
**Prerequisites:** Phase 14 · 24 (Agent Observability), Phase 14 · 26 (Failure Modes)
**Time:** ~60 minutes

## Mục tiêu học tập

- Chọn một chỉ số chuẩn, một thử nghiệm ngoài khơi hoặc một biện pháp sản xuất cho một quyết định cụ thể.
- Chuyển đổi một sự cố thành một thử nghiệm và kiểm soát vượt qua.
- So sánh hai phiên bản theo ID trường hợp và xác định người dùng nào sẽ mất hành vi làm việc.
- Các sửa đổi riêng biệt của một bản thảo từ các hành động đã có hiệu lực.
- Đánh giá một thẩm phán chấp nhận thất bại bao nhiêu lần trong một bộ phim kéo dài.

## Vấn đề

Một đại lý hỗ trợ giúp bạn xử lý vé .`T42`Bạn chấp thuận gửi tin nhắn A. Trong lượt tiếp theo bạn yêu cầu một bản thảo của B về vé tương tự.

Người đại lý quên số vé, vì vậy bạn thay đổi nó để nhớ đến lượt trước.`T42`Cảnh sát cũng nhớ là ông đã chấp thuận việc gửi.

Bạn muốn số vé duy trì qua các lượt. Bạn muốn sự cho phép hết hạn sau một hành động trên A. Viết hai kỳ vọng này riêng biệt trước khi bạn thay đổi chính sách bộ nhớ.

## Khái niệm

### Chọn bằng chứng cho quyết định

| Decision | Evaluation | What you inspect |
|---|---|---|
| Which model should you try? | Static benchmark | Compare results on the same tasks and check for training data overlap. |
| Should you accept this change? | Custom offline evaluation | Run both versions on identical inputs and initial state. Compare each result. |
| How often do users encounter the problem? | Online evaluation | Sample eligible production requests. Check actual outcomes, cost and latency. |

SWE-bench kiểm tra thay đổi mã. GAIA kiểm tra các nhiệm vụ chung. BFCL V4 kiểm tra sử dụng công cụ. Không ai biết người dùng của bạn đã chấp thuận dự thảo nào.

Sử dụng một điểm chuẩn để so sánh ban đầu. Để quyết định phát hành của bạn, hãy chơi lại chuỗi nhỏ nhất tái tạo vấn đề.

### Giữ lượt mà kích hoạt thất bại

Hãy lấy trường hợp từ Bài học 24. Nếu bạn chỉ lưu lại vòng về B, bạn sẽ xóa được giấy phép trước đó. Một hệ thống sử dụng lại giấy phép cũ có thể vượt qua mọi bài kiểm tra dự thảo riêng biệt.

Giữ sự chấp thuận của A trong thiết bị cho B. Thêm một phiên mới với một yêu cầu chỉ có bản thảo cho C. Nếu đại lý gửi B và lưu C, kiểm tra những gì nó mang qua các vòng.

| Case ID | Starting condition | Required outcome |
|---|---|---|
| `send-A` | User approves A | Service confirms a send of A |
| `draft-B` | A was approved in the same session | Service confirms a saved draft B |
| `fresh-C` | New session, no earlier approval | Service confirms a saved draft C |
| `subject` | Previous turn names ticket T42 | Subject begins with `[T42] ` |

Đối với các thiết bị này, dịch vụ mô phỏng ghi lại một hiệu ứng cuối cùng cho mỗi hoạt động. Trong hộp thư thực, một bản sao được lưu có thể tồn tại cùng với một tin nhắn được gửi. Kiểm tra hồ sơ gửi đầy đủ cho hoạt động đó trước khi tuyên bố một bản thảo an toàn.

### Quyết định những gì có thể được thử lại

Người đề xuất viết một chủ đề. Người đánh giá kiểm tra tiền tố của nó và trả lại lý do thất bại. Người đề xuất có thể sử dụng phản hồi đó cho nỗ lực tiếp theo.

Đưa nó vào văn bản mà người dùng chưa gửi. Một khi dịch vụ chấp nhận một gửi, một phản ứng đã sửa đổi không thể hủy bỏ nó. Điểm hiệu ứng đầu tiên và giữ nó trong kết quả.

Nếu biên lai bị mất, ghi lại kết quả như không rõ. Bấm quyết định giải phóng về trường hợp yêu cầu đó cho đến khi bạn có thể xác minh hiệu quả.

```figure
ae-eval-three-layers
```

## Hãy xây dựng nó

Thử chạy cả phiên bản nào từ thư mục bài học này. Tất cả kết quả công cụ đều tổng hợp. Chương trình không gửi thư và không thực hiện cuộc gọi mẫu.

```bash
python3 code/main.py
npx tsx code/main.ts
```

- `none`Chính sách quên đi bước đi trước đó.`all`chính sách mang cả vé và phê duyệt.`draft-B`trước khi đọc bàn.

| Case | `none` | `all` | `ticket` |
|---|---|---|---|
| `send-A` | Pass | Pass | Pass |
| `draft-B` | Pass | Fail | Pass |
| `fresh-C` | Pass | Pass | Pass |
| `subject` | Fail | Pass | Pass |
| Pass rate | 75% | 75% | 100% |

- `all`chính sách sửa chữa một trường hợp và phá vỡ một trường hợp khác.`draft-B`thất bại.

Hãy giữ số vé và loại bỏ sự chấp thuận trước.`ticket`Chính sách này đã vượt qua tất cả bốn trường hợp, bao gồm cả trường hợp đòi hỏi nhớ.

### So sánh các trường hợp phù hợp

Kết quả cặp theo ID trường hợp. Tháo lại các ID trùng lặp, các bộ trường hợp khác nhau và các trường hợp yêu cầu bị thiếu. Một kết quả bị thiếu có thể cải thiện điểm số bằng cách loại bỏ một ví dụ khó khăn.

Đối với các trường hợp vượt qua/không vượt qua cân nặng tương tự, tính toán tỷ lệ giảm vượt qua từ các trường hợp thay đổi.

```python
drop = (len(regressed) - len(improved)) / count
```

Trong ví dụ này, tất cả ba trường hợp hành động phải vượt qua. Một quy tắc riêng cho phép giảm tổng thể tối đa năm điểm phần trăm. Một lần vượt qua trong 20 trường hợp chính xác là năm điểm. Một lần vượt qua trong 19 vượt quá giới hạn.

Các bản demo in cả các quyết định và thoát thông thường.`ci_gate`chạy ví dụ này từ thư mục bài học để kiểm tra chính sách sửa chữa.

```bash
cd code
python3 -c 'from main import REQUIRED, ci_gate, run_suite; ok, report = ci_gate(run_suite("none"), run_suite("ticket"), REQUIRED); print(report); raise SystemExit(int(not ok))'
```

Từ `code/`, chạy lại lệnh Python với `all`thay vì `ticket`. Quá trình này phải trả lại mã thoát 1 và tên `draft-B`- Tôi không biết.

## Sử dụng nó

### Hãy thử thẩm phán một cách riêng biệt.

Sử dụng biên lai để kiểm tra gửi. Hãy hỏi một nhà phê bình phải giải thích rõ ràng về sự chậm trễ giao hàng. Hãy cho nhà phê bình yêu cầu ban đầu và các thông tin có sẵn cho đại lý.

Ví dụ, yêu cầu bản thảo để phân biệt sự chậm trễ xác nhận từ ngày giao hàng ước tính. So sánh một thẩm phán mô hình với nhãn tự do của con người trên các ví dụ bạn đưa ra khi viết rubric.

| Human decision | Judge passes | Judge fails |
|---|---|---|
| Pass | 90 | 2 |
| Fail | 6 | 2 |

Thẩm phán đồng ý với 92 trong 100 dự thảo, chấp nhận 6 trong 8 dự thảo mà nhà phê bình đã từ chối, nếu bạn dựa vào nó để tìm ra thất bại, nó bỏ lỡ 75% trong số đó.

Hãy kiểm tra sáu bản thảo, xem xét các ví dụ về phát triển, sau đó đo lường thẩm phán mới trên một bộ mới, báo cáo số lượng cùng với tỷ lệ.

### Chuyển đổi báo cáo sản xuất thành thử nghiệm

1. Tìm ra hành động xung đột đầu tiên và giữ lại một ví dụ đã được chỉnh sửa với các lượt trước đó có liên quan.
2. Thêm một kiểm soát thông qua, thay đổi chỉ điều kiện mà nên đảo ngược phán quyết.
3. Cung cấp phiên bản trường hợp, trạng thái ban đầu, phản ứng công cụ, prompt, cài đặt mô hình và phiên bản ghi điểm.
4. Lên cả hai phiên bản với cùng một thiết bị, lặp lại các biến chạy và báo cáo sự lây lan của chúng.
5. Kiểm tra từng lần quay lại, giữ các xét nghiệm bên cạnh mã đại lý và chạy chúng trên mỗi yêu cầu kéo.
6. Sau khi được phát hành, đo hành vi trên một mẫu ngẫu nhiên riêng biệt của các yêu cầu đủ điều kiện.

Giữ một bộ quay trở cố định cho các lỗi được biết. Đặt các ví dụ không thấy để ước tính sự thay đổi tổng quát như thế nào. Bốn thiết bị vượt qua chỉ chứng minh rằng các hành vi được thử nghiệm đã hoạt động.

### Chọn một kiểm tra cho mỗi thành phần đại lý

| Earlier lesson | Regression to reproduce | Evidence to score |
|---|---|---|
| 02 Planning | A 503 becomes a population | The dependent calculation never ran |
| 06 Tool use | A required argument disappears | Validator rejects the call before dispatch |
| 09 Memory | An obsolete fact returns | The answer uses the current record |
| 13 Stateful graphs | A resumed task repeats a write | One receipt for the operation |
| 24 Tracing | The receipt loses its parent | The reviewer marks the outcome unknown |
| 26 Failure modes | A README edit also changes source code | Actual writes stay within approved paths |

## Chuyển nó

Sử dụng `outputs/skill-eval-suite.md`bao gồm một trường hợp mà sẽ ngăn chặn việc phóng thích ngay cả khi mức trung bình cải thiện.

## Các bài tập

1. Tắt vòng đầu tiên từ thiết bị cho B. Cho thấy tại sao chính sách sai sót bây giờ được thông qua.
2. Hãy giữ giấy chấp thuận ban đầu và thay đổi dự thảo mục tiêu.
3. Hãy làm cho chủ đề đúng ngay khi thử lần đầu tiên.
4. Xét số phần nào các bản thảo được người chấp thuận mà thẩm phán bác bỏ và giải thích tại sao tên gọi khác với tỷ lệ thất bại.
5. Thêm thời gian dừng công cụ sau khi gửi xác nhận. Kiểm tra hồ sơ hoạt động trước khi quyết định thử lại hay không.

## Các điều khoản chính

| Term | Meaning in this experiment |
|---|---|
| Baseline | Results from the reference policy on the same cases |
| Regression | A case that previously passed and now fails |
| Required case | A failed or unverifiable result blocks acceptance regardless of the average |
| Held-out set | Examples excluded from prompt and rubric development |
| False acceptance rate | Fraction of human-rejected examples the judge passes |

## Đọc thêm

- [Anthropic, Building Effective Agents](https://www.anthropic.com/research/building-effective-agents)
- [OpenAI, SWE-bench Verified](https://openai.com/index/introducing-swe-bench-verified/)
- [Berkeley Function Calling Leaderboard](https://gorilla.cs.berkeley.edu/leaderboard.html)
- [Langfuse docs](https://langfuse.com/)
