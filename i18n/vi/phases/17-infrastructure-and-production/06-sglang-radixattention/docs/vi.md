# Prefix-Cache Serving  RadixAttention và KV Reuse

> Chế độ dự trữ KV như một tài nguyên có thể sử dụng lại được lưu trữ trong một cây gốc, và thay đổi lịch trình với nó: thay vì FCFS (người đến đầu tiên, người được phục vụ đầu tiên), chính sách mặc định của vLLM, một trình lập lịch có ý thức về cache ưu tiên các yêu cầu với các phụ đề chia sẻ dài hơn  hiệu quả là một chiều sâu đầu tiên của đường xuyên gốc để các nhánh nóng vẫn ở trong HBM. SGLang là động cơ được xây dựng dựa trên ý tưởng này, mặc dù chính sách mặc định của nó được vận chuyển là `fcfs`và nhu cầu lập lịch trình trước tiên dài nhất `--schedule-policy lpm`(đánh giá so với SGLang v1.0.0, tháng 12 năm 2026). Báo báo cáo thông qua cao hơn đến 6,4 lần so với các hệ thống cơ sở 2023 trên các nhiệm vụ chuẩn của nó, với tỷ lệ hit cache từ 50% đến 99%. Tài liệu của SGLang cho biết nó chạy trên hơn 400.000 GPU.

**Type:** Learn
**Languages:** Python, TypeScript (stdlib, toy radix-tree cache + cache-aware scheduler)
**Prerequisites:** Phase 17 · 04 (Serving Engine Internals), Phase 14 (Agentic RAG)
**Time:** ~75 minutes

## Mục tiêu học tập

- Chụp đồ họa RadixAttention: cách các tiền tố được lưu trữ trong một cây radix và cách các khối KV được chia sẻ qua các chuỗi có gốc cùng một nhánh.
- Giải thích lập trình biết cache và tại sao FCFS là sai đối với giao thông cao tiền tố.
- Xét tốc độ dự kiến cho khối lượng công việc với tốc độ hit prefix-cache và phân phối chiều dài nhanh chóng.
- Hãy cho tên kỷ luật đặt hàng nhanh cho số 6.4x thực với một lợi thế bị mất.

## Vấn đề

Một động cơ phục vụ mà không có cache tiền tố xử lý mỗi yêu cầu của prompt như là không minh bạch. Ngay cả khi 5.000 yêu cầu RAG đều bắt đầu với cùng một lệnh hệ thống 2.000 token cộng với cùng một nguyên tắc lấy lại, nó điền trước 2000 token 5000 lần. GPU làm việc tương tự nhiều lần. Đó là tình trạng của dịch vụ mã nguồn mở khi SGLang được xuất bản vào năm 2023. vLLM đã có Caching Prefix tự động kể từ v0.4.0 (Từ tháng 3 năm 2024), và vLLM hiện tại bật nó theo mặc định cho các mô hình hỗ trợ nó.

Quan sát: các yêu cầu trong tải công việc của agentc và RAG hầu như luôn chia sẻ các tiền đề dài. Các yêu cầu hệ thống, các sơ đồ công cụ, vài lần chụp ví dụ, tiêu đề truy xuất, lịch sử cuộc trò chuyện  tất cả lặp lại qua các yêu cầu. Nếu bạn lưu trữ bộ nhớ cache KV cho tiền đề đó một lần và sử dụng lại, bạn sẽ không phải điền lại nó một lần nữa.

RadixAttention thực hiện chính xác điều này. Các mã thông báo được lập chỉ mục trong một cây gốc; mỗi nút sở hữu các khối KV cho chuỗi mã thông báo trên con đường của nó từ gốc. Một yêu cầu mới đi qua cây: bất kỳ nút nào có mã thông báo phù hợp lại sử dụng các khối KV của nút đó. Chi phí điền trước trở nên tương xứng với hậu tố "mới", chứ không phải yêu cầu đầy đủ.

Thách thức là lập lịch. Nếu hai yêu cầu chia sẻ 2000 mã thông báo trước và một thứ ba chia sẻ chỉ 200 mã thông báo của cùng một mã thông báo trước, bạn muốn phục vụ hai yêu cầu chia sẻ dài cùng nhau để các mã thông báo trước dài vẫn ở trong HBM. FCFS làm ngược lại  nó phục vụ ai đến đầu tiên, có khả năng trục xuất chi nhánh nóng trước khi yêu cầu dài tiếp theo đạt được.

## Khái niệm

### Cây gốc như một chỉ số KV

Một cây gốc (trie nhỏ gọn) lưu trữ chuỗi token. Mỗi nút sở hữu một phạm vi token và các khối KV được tính toán cho phạm vi đó. Trẻ em mở rộng chuỗi một hoặc nhiều token.

```
root
 |- "You are a helpful assistant..."  (2,000 tokens, 124 KV blocks)
      |- "Context: <doc A>..."        (500 tokens, 31 blocks)
           |- "Question: Alice..."    (80 tokens, 5 blocks)
           |- "Question: Bob..."      (95 tokens, 6 blocks)
      |- "Context: <doc B>..."        (520 tokens, 33 blocks)
```

Một yêu cầu mới được gửi với hệ thống prompt + "Context: <doc A>" + "Question: Carol". Scheduler chạy: hệ thống prefix phù hợp (124 khối được sử dụng lại), doc-A nhánh phù hợp (31 khối được sử dụng lại), sau đó chỉ phân bổ các khối mới cho "Question: Carol" (4 khối). Chi phí prefill: 4 khối mã thông báo mới. Không cây: 160 khối. ~40x tiết kiệm trên prefill.

### Lịch trình lưu trữ

Việc tái sử dụng được hỗ trợ bởi Radix Tree là vô ích nếu bộ nhớ cache bị hỏng.

1. **Depth-first dispatch**Khi chọn yêu cầu tiếp theo từ hàng, hãy chọn yêu cầu được gốc ở cùng một nhánh với bộ chạy hiện tại. Điều này giữ cho nhánh nóng bị gắn.
2. **LRU at branch level, not block level**. Tránh ra toàn bộ nhánh (bắt đầu từ lá ngắn nhất sử dụng) thay vì các khối riêng lẻ, do đó hình dạng cache phù hợp với hình dạng gốc.

FCFS vi phạm cả hai, một yêu cầu chia sẻ 2.000 token nằm phía sau một yêu cầu chia sẻ 50, sau đó chi nhánh 2.000 token bị đuổi để chấp nhận một token 50.

### Số điểm chuẩn bạn nên ghi nhớ

Tất cả trừ những thứ cuối cùng đến từ báo cáo SGLang (arXiv:2312.07104), đo lường so với hệ thống cơ sở năm 2023.

- Tăng đến 6,4 lần thông qua cao hơn trong các nhiệm vụ của giấy: kiểm soát đại lý, lý luận hợp lý, chỉ số tham chiếu ít lần, giải mã JSON, đường ống RAG và trò chuyện nhiều lượt.
- Tỷ lệ hit cache trên các chỉ số chuẩn: 50% đến 99%.
- Một tháng phục vụ Chatbot Arena: tỷ lệ hit 52,4% cho LLaVA-NeXT-34B và 74,1% cho Vicuna-33B, làm giảm độ trễ token đầu tiên của Vicuna-33B trung bình 1,7x.
- Đối với vLLM hiện tại không có số liệu nguồn chính để ghi nhớ. cả hai công cụ cache tiền đề bây giờ, vì vậy đo trên lưu lượng truy cập của riêng bạn.
- Hơn 400.000 GPU chạy SGLang, theo tài liệu của nó (đọc tháng 12 năm 2026).

### Việc đặt hàng đã làm cho anh

Một lợi nhuận lớn như vậy phụ thuộc vào việc đặt hàng mẫu đơn giản nhất quán. Nếu khách hàng của bạn xây dựng các yêu cầu như `[system, tools, context, history, question]`trong một số yêu cầu và `[system, context, tools, history, question]`Trong những người khác, cây không thể tìm thấy tiền tố được chia sẻ.

Chế độ đầu tư của kỹ sư: mẫu yêu cầu của bạn là một khóa cache. Dũng chỉnh thứ tự. Đặt mọi thứ không thay đổi (hệ thống, công cụ, sơ đồ) trước. Đặt ngữ cảnh tìm kiếm tiếp theo. Đặt câu hỏi người dùng cuối cùng. Đừng để nội dung động vào tiền tố.

Việc phân hủy của bài báo cho thấy lý do tại sao điều này quan trọng: tỷ lệ truy cập cache cao hơn dẫn đến kích thước lô lớn hơn, thông qua cao hơn và thời gian trễ thấp hơn (Hình 8).

Một nghiên cứu trường hợp được báo cáo: ProjectDiscovery đã viết rằng việc di chuyển nội dung động ra khỏi tiền tố có thể lưu trữ đã đưa triển khai của nó từ 7% lên tỷ lệ truy cập lưu trữ 74% trong một thay đổi. Đó là con số của công ty cho lưu lượng truy cập của riêng mình, không phải là một phép đo được thực hiện trong khóa học này.

### Ở đâu RadixAttention thắng và thua

Chiến thắng:
- RAG (chương tự thu thập cùng một câu hỏi khác nhau).
- Các đại lý (chương trình công cụ tương tự, truy vấn khác nhau).
- Nói chuyện với hệ thống nhanh chóng.
- Lượng công việc bằng giọng nói / thị giác với các đoạn văn lặp đi lặp lại.

Lose (không có tiền tố được chia sẻ để sử dụng lại):
- Sản xuất một lần với các yêu cầu độc đáo (sự hoàn thành mã, trò chuyện mở không cần yêu cầu hệ thống).
- Các lệnh động động nơi mỗi yêu cầu liên kết nội dung độc đáo vào tiền tố.

### Tại sao đây là một vấn đề lập trình, không chỉ là một vấn đề hạt nhân

Bạn có thể thực hiện KV tái sử dụng như một thủ thuật hạt nhân. Nhìn sâu của SGLang là việc tái sử dụng chỉ trả tiền nếu lập trình viên giữ cho chi nhánh nóng cư trú. Chính sách " tái sử dụng nếu có sẵn" ngây thơ sẽ làm tăng bộ nhớ cache dưới tải hỗn hợp.

### Sự tương tác với vLLM

Hai hệ thống này không phải là đối thủ cạnh tranh nghiêm ngặt, và cả hai đều có tiền đề cache. vLLM đã thêm Automatic Prefix Caching vào v0.4.0 (tháng 3 năm 2024) sau `--enable-prefix-caching`; trong vLLM hiện tại nó được bật theo mặc định cho các mô hình hỗ trợ nó (đánh giá so với v0.34.0, tháng 11 năm 2026; `--no-enable-prefix-caching`vLLM phân tích từng khối KV cùng với tất cả mọi thứ trước đó và sử dụng lại chuỗi dài nhất của các khối đầy đủ vào lúc bắt đầu của một lời nhắc; lập trình mặc định của nó là người đến đầu tiên, người được phục vụ đầu tiên. SGLang chỉ mục bộ nhớ cache như một cây radix. mặc định của nó `--schedule-policy`cũng là `fcfs`(đánh giá so với v1.0.0, tháng 12 năm 2026); `--schedule-policy lpm`Các yêu cầu được lập trình theo tiền tố được chia sẻ dài nhất. Đối với các khối lượng công việc bị chi phối bởi tiền tố tái sử dụng, hãy thử SGLang với `--schedule-policy lpm`Đầu tiên. Đối với các mục đích chung không có mẫu tiền tố mạnh mẽ, vLLM là mặc định thông thường.

```figure
roofline
```

## Sử dụng nó

`code/main.py`thực hiện một bộ nhớ cache KV toy radix-tree cộng với một trình lập lịch với hai chính sách: FCFS và cache-aware. chạy tải trọng công việc tương tự qua cả hai, báo cáo tỷ lệ hit prefix-cache và thông suất delta. Sau đó chạy một tải trọng công việc "scrambled ordering" để hiển thị sự sụp đổ lợi nhuận.

- [Inside an LLM Serving GPU](https://aiengineeringfromscratch.com/inside-an-llm-serving-gpu?workload=shared&shared=4096)máy hiển thị bộ nhớ cache radix trên một chạy thực tế L4. Bốn nhóm mỗi có hệ thống nhắc 4.096 token riêng của họ. yêu cầu đầu tiên của một nhóm tính toán lời nhắc của mình. Trong khi lời nhắc đó vẫn ở trong bộ nhớ cache, yêu cầu sau đó của nhóm tính toán chỉ câu hỏi 128 token. tắt bộ nhớ cache radix để xem trung bình token đầu tiên đi từ 479 ms đến 14.706 ms.

## Chuyển nó

Bài học này sẽ mang lại kết quả `outputs/skill-radix-scheduler-advisor.md`. Với mô tả khối lượng công việc (phương dạng mẫu đơn giản, mô hình thu hồi, số lượng người thuê cùng lúc), nó tạo ra một đơn đặt hàng đơn giản và một đi/không đi cho việc chấp nhận SGLang.

## Các bài tập

1. Đi chạy`code/main.py`. So sánh FCFS và cache-aware trên cùng tải trọng công việc.
2. Thay đổi tải trọng để các yêu cầu chuyển đổi ngẫu nhiên `[system, tools, context]`- Chuyện gì xảy ra với tốc độ?
3. Xét chi phí HBM của việc giữ một hệ thống lập tức 2.000 token cư trú như một nhánh radix trên Llama 3.1 8B. So sánh với chi phí của một lô 16 chuỗi mà không sử dụng lại tiền đề.
4. Đọc bài báo SGLang RadixAttention. Giải thích bằng ba câu tại sao việc xả lôi lôi lôi lôi lôi hình cây hơn việc xả lôi lôi lôi lôi lôi lôi lôi lôi lôi lôi lôi lôi lôi dưới khối lượng nặng.
5. Một khách hàng báo cáo chỉ 8% tỷ lệ cache hit.

## Các điều khoản chính

| Term | What people say | What it actually means |
|------|----------------|------------------------|
| RadixAttention | "the SGLang thing" | KV cache indexed as a radix tree so shared prefixes reuse blocks |
| Radix tree | "compact trie" | Tree where each node owns a token range and its KV blocks |
| Cache-aware scheduler | "hot-branch-first" | Scheduler that prefers requests sharing the resident branch |
| Prefix-cache hit rate | "how much of your prompt was free" | Fraction of prompt tokens served from reused KV blocks |
| FCFS | "first-come first-served" | Default scheduling that breaks prefix locality |
| Branch-level LRU | "evict the leaf" | Eviction policy matched to radix shape |
| Prompt template ordering | "the cache key" | The prompt's component order determines what the tree can share |
| System prompt pinning | "resident prefix" | Keep the immutable system portion pinned to avoid eviction thrash |

## Đọc thêm

- [SGLang GitHub](https://github.com/sgl-project/sglang) nguồn và tài liệu.
- [SGLang documentation](https://sgl-project.github.io/) RadixCông tâm và chi tiết lịch trình.
- [SGLang paper — Efficiently Programming Large Language Models (arXiv:2312.07104)](https://arxiv.org/abs/2312.07104) tham chiếu thiết kế.
- [LMSYS blog — SGLang with RadixAttention](https://www.lmsys.org/blog/2024-01-17-sglang/) Số điểm tham chiếu và lý do lập trình viên.
- [vLLM — Automatic Prefix Caching](https://docs.vllm.ai/en/latest/features/automatic_prefix_caching/) Thực hiện dựa trên hash của vLLM (một hash cho mỗi khối KV, được chuỗi với tiền tố của nó), để so sánh.
