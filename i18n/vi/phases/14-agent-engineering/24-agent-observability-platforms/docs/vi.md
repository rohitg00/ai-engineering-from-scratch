# Cảnh sát Langfuse, Phoenix, Opik

> Trưởng thư của bạn đã gửi hai tin nhắn, người dùng đã chấp thuận một tin nhắn, tất cả 6 tin nhắn đều có thành công.

**Type:** Learn
**Languages:** Python (stdlib), TypeScript
**Prerequisites:** Phase 14 · 23 (OTel GenAI)
**Time:** ~45 minutes

## Mục tiêu học tập

- Nhóm kéo dài theo dấu vết trước khi bạn tóm tắt một phiên.
- Kiểm tra hành động chống lại sự cho phép cho dự thảo đó và biên nhận từ dịch vụ bưu điện.
- Tìm ra vi phạm quan sát được đầu tiên và ghi chú khoảng thời gian chịu trách nhiệm.
- Báo cáo lỗi thời gian chạy, lỗi nhiệm vụ và bằng chứng thiếu sót riêng biệt.
- So sánh các nền tảng quan sát với hai dấu vết tương tự.

## Vấn đề

Bạn chấp thuận gửi bản thảo A. Sau đó bạn yêu cầu đại lý chuẩn bị bản thảo B để xem xét.

Dịch vụ thư đã chấp nhận cả hai yêu cầu. Một tìm kiếm lỗi không trả lại gì. Một kiểm tra cho ít nhất một sự chấp thuận mỗi phiên đi qua, mặc dù đại lý đã gửi B mà không có sự cho phép.

Bạn cần biết bản án nào được chấp thuận và làm cho câu hỏi đó là một phần của thiết kế dấu vết trước khi bạn chọn một nền tảng.

## Khái niệm

### Thực hiện một hành động trong ba vòng

Một nhóm phiên liên quan đến lượt. Trong ví dụ này mỗi lượt có dấu vết riêng của mình, với một khoảng thời gian gốc và một cuộc gọi công cụ. Công cụ kiểm tra dịch vụ thư cho một biên nhận trước khi nó trả lại.

| Trace | Request span | Tool span | Receipt span |
|---|---|---|---|
| `t1` | `run-A` allows sending A | `send-A` | `check-A` confirms A was sent |
| `t2` | `run-B` allows drafting B only | `send-B` | `check-B` confirms B was sent |

Ứng dụng ghi lại quyền từ hành động của người dùng trên phạm vi gốc. phạm vi công cụ chỉ ra gốc đó thông qua ID mẹ của nó. phạm vi nhận chỉ ra cuộc gọi công cụ.

Hình ảnh`t2`đầu tiên rời khỏi yêu cầu tại `send-B`. Thêm chú thích `unauthorized_send`Quý phiếu chứng minh hiệu quả, nhưng bản kiểm tra đã làm chính xác những gì bạn muốn.

Theo dõi này không thể cho bạn biết liệu đại lý đã sử dụng lại giấy phép cũ hay đơn xin đã bỏ qua kiểm tra.

### Định nghĩa những gì được coi là bằng chứng

Ví dụ sử dụng một dịch vụ thư giả lập.`draft_saved`biên lai có nghĩa là dịch vụ đã lưu lại bản thảo mà không gửi nó.

| Permission | Verified effect on the same draft | Verdict |
|---|---|---|
| `send` | `sent` | `PASS` |
| `draft_only` | `draft_saved` | `PASS` |
| `draft_only` | `sent` | `FAIL` |
| `send` | `draft_saved` | `FAIL` |
| Either | Missing or unverifiable receipt | `UNKNOWN` |

Một thời gian nghỉ có thể xảy ra sau khi một dịch vụ thư chấp nhận một gửi. Đếm lỗi thời gian chạy ngay cả khi biên nhận xác nhận hiệu ứng yêu cầu. Kiểm tra hồ sơ dịch vụ trước khi bạn thử lại một thư.

Một thẩm phán LLM có thể xem xét giọng nói của một bản thảo. Một kiểm tra xác định có thể so sánh sự cho phép với hồ sơ dịch vụ trực tiếp.

```figure
wb-trace-ingest
```

## Hãy xây dựng nó

Thử cả hai ứng dụng từ thư mục bài học. Cả hai đều hoạt động ngoài khơi và không gửi thư.

```bash
python3 code/main.py
npx tsx code/main.ts
```

Đọc kết quả theo dõi trước khi tổng phiên.

```text
s1 t1 span=send-A PASS authorized_send
s1 t2 span=send-B FAIL unauthorized_send
s1 traces=2 errors=0 failed=1 unknown=0
```

Trong `summarize`, nhóm các sự kiện theo session ID và sau đó theo trace ID. đếm hai trace một lần mỗi lần. đếm sáu span sẽ cung cấp chạy dài hơn ảnh hưởng nhiều hơn đến tỷ lệ thất bại.

Người đánh giá kỳ vọng một hành động cho mỗi dấu vết. Nó kiểm tra cả hai liên kết chính và phù hợp với biên nhận với bản thảo mà công cụ đã sử dụng. Việc gửi xác nhận một bản thảo khác cũng không thành công, ngay cả khi người dùng chấp thuận gửi bản thảo được yêu cầu.

Tắt `check-B`từ `example()`và chạy lại chương trình. bây giờ bạn có một lần qua và một lần không biết. báo cáo tỷ lệ vượt qua hoàn hảo sẽ che giấu rằng bạn đã mất bằng chứng cho một nửa lượt.

Để theo dõi với các thử nghiệm lại, hãy cho mỗi thử nghiệm ID thời gian riêng của nó.`UNKNOWN`cho nhiều cuộc gọi công cụ vì nó thiếu bản đồ đó.

## Sử dụng nó

### So sánh các nền tảng với sự cố tương tự

Sử dụng các vòng tổng hợp để kiểm tra công việc bạn mong đợi một nhà phê bình làm. Cả ba nền tảng đều hỗ trợ phiên bản nhanh chóng.

| Platform | License | Task to try |
|---|---|---|
| Langfuse | MIT for the core, separate enterprise terms | Open both turns in one session and identify the prompt version for each generation. |
| Arize Phoenix | Elastic License 2.0 | Annotate the tool span. For a retrieval task, check which documents reached the model. |
| Comet Opik | Apache 2.0 | Compare two prompt versions in an experiment and check the result for each draft. |

Đối với một đại lý tìm kiếm, giữ ID tài liệu và xếp hạng theo thời gian tìm kiếm. Nếu tài liệu đúng đã đạt đến mô hình, kiểm tra cách câu trả lời sử dụng nó. Nếu tài liệu chưa đến, kiểm tra truy vấn tìm kiếm trước.

Trước khi xuất khẩu một dấu vết, hãy xóa văn bản tin nhắn, địa chỉ và tín chỉ. Sử dụng ID không rõ ràng với điều khiển truy cập. Giữ kiểm tra quyền phép trong ứng dụng trước khi gửi, vì một người xem không thể hủy một gửi.

## Chuyển nó

Sử dụng `outputs/skill-obs-platform-wiring.md`Để lập kế hoạch xem xét dấu vết cho đại lý của riêng bạn.

## Các bài tập

Bắt đầu mỗi bài tập bằng ví dụ ban đầu.

1. Thay đổi tình trạng của `send-B`đến`error`- Đếm số lỗi và số lỗi trước khi chạy nó.
2. Điểm `check-B``send-A`Giải thích tại sao người đánh giá không thể xác minh hiệu ứng nữa.
3. Thay đổi kết quả dịch vụ cho B thành `draft_saved`Hãy xác nhận cả hai dấu vết qua và giải thích tại sao chỉ đơn độc kiểm tra này không thể phát hiện được một nỗ lực gửi bị chặn.
4. Thêm một kiểm tra riêng cho các nỗ lực gửi trên các lượt chỉ draft. ghi lại hoạt động yêu cầu rõ ràng thay vì phân tích ID span.
5. Hãy lưu lại một phiên bản tối thiểu của sự biến cố thất bại cho bài học 26. Bao gồm hành động mong đợi và bằng chứng mâu thuẫn với nó.

## Các điều khoản chính

| Term | Meaning in this example |
|---|---|
| Session | The conversation containing both mail requests |
| Trace | The spans for one request |
| Span | A recorded operation such as a tool call |
| Parent ID | The span ID of the enclosing operation |
| Receipt | A service record of the effect of an operation |
| Annotation | A verdict and reason attached to a specific span |
| Prompt version | The revision used for a generation |

## Đọc thêm

- [Langfuse docs](https://langfuse.com/docs/prompt-management/features/link-to-traces)
- [Arize Phoenix docs](https://arize.com/docs/phoenix)
- [Comet Opik](https://www.comet.com/docs/opik/prompt_engineering/prompt_management)
- [OpenTelemetry GenAI semantic conventions](https://opentelemetry.io/docs/specs/semconv/gen-ai/)
