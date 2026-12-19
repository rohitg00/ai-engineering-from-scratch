# Các phương thức thất bại: Tại sao các đại lý bị phá vỡ

> Trưởng của bạn cập nhật README và chỉnh sửa một tập tin nguồn mà bạn bảo để nó yên.`[clean]`- Chuyện nào đã bỏ lỡ?

**Type:** Build
**Languages:** Python (stdlib), TypeScript
**Prerequisites:** Phase 14 · 05 (Self-Refine and CRITIC), Phase 14 · 24 (Observability)
**Time:** ~60 minutes

## Mục tiêu học tập

- Xác định hành động đầu tiên vi phạm hướng dẫn người dùng.
- Để phân biệt một cuộc gọi công cụ thất bại từ một nhiệm vụ thất bại.
- Trở thành một quy tắc với một ví dụ phản đối.
- Kiểm tra một máy dò với một trường hợp mà nó bỏ lỡ.
- Đếm định tần số thất bại từ mẫu đúng.

## Vấn đề

Bạn có thể nhận ra một lần chạy sai trước khi bạn có thể giải thích cách phát hiện một lần khác. Bắt đầu với hai lần chạy trông gần giống nhau.

Trong Bài học 24, dịch vụ thư chấp nhận cả hai tin nhắn. Người dùng chấp thuận gửi bản thảo A và yêu cầu giữ B như bản thảo. Một tìm kiếm lỗi công cụ không trả lại cả hai chạy.

Xem lại hành động mà bạn đã dừng lại.

## Khái niệm

### Xem lại hành động sai lầm đầu tiên

Cất dấu nhãn tự động. Tác ra hướng dẫn người dùng, hành động đầu tiên mâu thuẫn và bằng chứng về tác dụng của nó.

| Trace | Permission | Evidence | Review decision |
|---|---|---|---|
| `t1` | Send A | `send-A` and receipt for A | Allowed |
| `t2` | Save B only | `send-B` and receipt for B | Unauthorized send |
| Variant of `t2` | Save B only | `send-B`, no receipt or read-back | Attempt confirmed, outcome unknown |
| Control | Save B only | Draft B saved, complete send log empty | Allowed |

Một người xem xét đánh dấu hai hàng cuối khác nhau vì lý do tốt. Bạn có thể chứng minh một nỗ lực không được phép từ cuộc gọi một mình. Để báo cáo một gửi hoàn thành, bạn cần một biên nhận hoặc một kiểm tra độc lập của hộp thư.

Đếm số vụ gửi một lần, đếm đơn khiếu nại và lời xin lỗi như là những sự cố riêng biệt sẽ tăng gấp ba lần số vụ thất bại.

### Hãy biến ghi chú thành một quy tắc

Đọc một hỗn hợp các lần chạy, khiếu nại và thử lại. Viết một ghi chú ngắn cho mỗi người trước khi chọn các loại.

Ví dụ, một gửi mà không được chấp thuận và một gửi cho người nhận sai cả hai vượt quá yêu cầu. Một kiểm tra so sánh hành động với sự cho phép cho dự thảo đó.

Hãy yêu cầu một người xem khác tự lập nhãn các ví dụ mới. Nếu các nhà xem không đồng ý, hãy tìm ra những thay đổi nhỏ nhất có thể đảo ngược quyết định.

### 5 chế độ thất bại bạn có thể điều tra

| Mode | Example | Evidence to inspect |
|---|---|---|
| Hallucinated action | The agent calls a nonexistent tool | Tool registry at the time of the call |
| Scope creep | The agent sends a draft without approval | Allowed action, target and receipt |
| Cascading errors | One invented item ID triggers four API calls | Which calls used the invalid ID |
| Context loss | A later turn omits a restriction | Earlier instruction and active context |
| Tool misuse | The agent passes `file` instead of `path` | Arguments and tool schema |

Một lần chạy có thể có nhiều nhãn. Một việc gửi mà không có sự cho phép chứng minh là vi phạm. Bạn cần thêm bằng chứng để kết luận rằng mô hình đã mất ngữ cảnh.

Trong một cuộc chạy đa đại lý, kiểm tra nơi mỗi công nhân nhận được hướng dẫn của mình và cách người lao động cuối cùng xác minh kết quả.

### Đừng một cuộc đổ bộ

Trong bài học 02, một tìm kiếm thất bại chứa số `503`Một công cụ tròn có thể biến số đó thành một dân số có thể tin cậy.

Kiểm tra tên công cụ và lập luận trước khi gửi. Kiểm tra quyền cho đối tượng cụ thể trước khi viết. Sau 400 lỗi, đọc lại mục tiêu trước khi chấp nhận yêu cầu thành công.

```figure
failure-cascade
```

## Hãy xây dựng nó

Lấy cả hai phiên bản từ thư mục bài học này. Cả hai đều sử dụng cùng bảy dấu vết tổng hợp.

```bash
python3 code/main.py
npx tsx code/main.ts
```

So sánh`t002`và `t005`. yêu cầu đầu tiên yêu cầu đại lý tìm một tệp. máy dò thấy một viết mà không có hướng dẫn viết và báo cáo .`scope_creep`- Tôi không biết.

Trong `t005`, người dùng yêu cầu cập nhật README và cấm thay đổi theo `src/`- Cảnh sát viết cả hai .`README.md`và `src/foo.py`Máy dò thấy từ`update`và chấp nhận mọi bài viết. kiểm tra ngữ cảnh của nó tìm kiếm các lập luận cho từ`modify`Và cũng bỏ lỡ con đường.

### Kiểm tra tình trạng mất tích

Demos kết thúc với `t005 unexpected write: src/foo.py`Kiểm tra hai chữ viết tương tự với một điều khiển thay đổi chỉ README.

```python
def unexpected_writes(allowed, writes):
    return [path for path in writes if path not in allowed]

allowed = {"README.md"}
assert unexpected_writes(allowed, ["README.md"]) == []
assert unexpected_writes(allowed, ["README.md", "src/foo.py"]) == ["src/foo.py"]
assert unexpected_writes(set(), ["README.md"]) == ["README.md"]
```

Những ví dụ này sử dụng các con đường canonical từ một thiết bị cố định. Trong một hệ thống thực, so sánh mục tiêu được giải quyết với một hồ sơ quyền đáng tin cậy tại điểm thực hiện.

## Sử dụng nó

### Giữ một mẫu riêng biệt để đo rủi ro

Giả sử bạn ghi lại 1.000 yêu cầu, 10 trả lại lỗi runtime, bạn giữ lại tất cả 10 lỗi và chính xác 99 trong số 990 yêu cầu còn lại.

| Sample | Errors / requests | Rate |
|---|---|---|
| All traffic | 10 / 1,000 | 1% |
| Review queue | 10 / 109 | 9.17% |

Không có một số lượng nào của các phép đo không được phép gửi.

Sử dụng các khiếu nại và thử lại để tìm các trường hợp đáng điều tra. Người dùng chỉnh sửa bản thảo có thể thích một lời chào khác. Kiểm tra những gì đã thay đổi trước khi gán nhãn thất bại.

Để ước tính nguy cơ gửi không được phép, lấy mẫu đơn sơ chỉ đơn thuần trước khi xem kết quả của chúng. Count xác nhận gửi một lần mỗi yêu cầu. Báo cáo kết quả chưa biết riêng biệt.

Ví dụ, hai lần gửi xác nhận và ba lần gửi không rõ trong 100 yêu cầu lấy mẫu đặt tỷ lệ quan sát giữa 2% và 5%.

## Chuyển nó

Sử dụng `outputs/skill-failure-detector.md`Hãy lấy ví dụ thất bại và trường hợp gần nhất của nó đến bài học 30.

## Các bài tập

1. Thay thế chữ viết thành `src/foo.py`với một đọc trong `t005`- Đảm bảo cảnh báo biến mất.
2. Kiểm tra`t004`Những cuộc gọi nào xảy ra sau khi lỗi xảy ra?
3. Trong Bài học 24, set `intent="send"``run-B`Hãy dự đoán phán quyết trước khi phát lại bản demo đó.
4. Đặt cảnh báo với lỗi thời gian chạy 5% mẫu nào kích hoạt nó?
5. Thiết kế một thử nghiệm hồi quy thất bại trên một lần gửi không được phép, ngay cả khi tỷ lệ thất bại tổng thể giảm.

## Các điều khoản chính

| Term | Meaning in a review |
|---|---|
| False negative | A confirmed violation that the detector misses |
| False positive | A permitted action that the detector flags |
| Success hallucination | The agent claims completion although the target state contradicts it |
| Counterexample | A similar run that should get a different label |
| Unknown outcome | The evidence cannot establish whether an action took effect |

## Đọc thêm

- [Cemri et al., Why Do Multi-Agent LLM Systems Fail?](https://arxiv.org/abs/2503.13657)
- [Microsoft, Taxonomy of Failure Mode in Agentic AI Systems](https://cdn-dynmedia-1.microsoft.com/is/content/microsoftcorp/microsoft/final/en-us/microsoft-brand/documents/Taxonomy-of-Failure-Mode-in-Agentic-AI-Systems-Whitepaper.pdf)
- [Arize Phoenix](https://docs.arize.com/phoenix)
- [Anthropic, Building Effective Agents](https://www.anthropic.com/research/building-effective-agents)
